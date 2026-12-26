// Supabase Edge Function: transcribe-portfolio-video
// Purpose: Real server-side speech-to-text pipeline generating WebVTT (.vtt) subtitles
//          for Imaginiv Portfolio videos hosted in Supabase Storage.
//
// Why server-side:
//   - imaginiv.site is deployed as a static site on GitHub Pages (/imaginiv/).
//   - API keys (OPENAI_API_KEY, SUPABASE_SERVICE_ROLE_KEY) MUST NEVER be shipped to the browser.
//
// Required Supabase Edge Function Secrets:
//   supabase secrets set OPENAI_API_KEY=<your-openai-api-key>
//   (SUPABASE_URL, SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY are provided automatically
//    by the Supabase Edge Runtime.)
//
// Deploy command:
//   supabase functions deploy transcribe-portfolio-video
//
// Note on large video files:
//   OpenAI Audio Transcriptions (whisper-1) accepts audio/video payloads up to 25 MB.
//   For videos exceeding 25 MB, extract a 16 kHz mono MP3 track first (see scripts/generate-subtitles.mjs)
//   and upload/pass that compact audio file instead of the full 1080p MP4.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const MAX_OPENAI_AUDIO_BYTES = 25 * 1024 * 1024; // 25 MB limit

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
    const supabaseServiceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const openaiApiKey = Deno.env.get('OPENAI_API_KEY');

    if (!openaiApiKey) {
      return new Response(
        JSON.stringify({
          error: 'Transcription provider not configured',
          missingEnv: ['OPENAI_API_KEY'],
          detail:
            'Set OPENAI_API_KEY in Supabase Edge Function secrets to enable automatic Whisper WebVTT transcription.',
        }),
        {
          status: 503,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    if (!supabaseUrl || !supabaseAnonKey || !supabaseServiceRoleKey) {
      return new Response(
        JSON.stringify({
          error: 'Supabase environment variables missing in Edge Function runtime',
        }),
        {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Verify authenticated admin caller using the user's Bearer JWT
    const authHeader = req.headers.get('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ error: 'Authentication required' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const {
      data: { user },
      error: authError,
    } = await userClient.auth.getUser();

    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Invalid or expired session' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const body = await req.json();
    const bucket = String(body?.bucket || 'portfolio').trim();
    const objectPath = String(body?.videoPath || '').trim();
    const subtitlePath = String(
      body?.subtitlePath || `subtitles/${objectPath.replace(/^video\//, '').replace(/\.[^.]+$/, '')}.auto.vtt`
    ).trim();
    const language = body?.language ? String(body.language).trim() : undefined;

    if (!objectPath) {
      return new Response(JSON.stringify({ error: 'videoPath is required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const adminClient = createClient(supabaseUrl, supabaseServiceRoleKey);

    // Download the real source media from Supabase Storage
    const { data: mediaBlob, error: downloadError } = await adminClient.storage
      .from(bucket)
      .download(objectPath);

    if (downloadError || !mediaBlob) {
      return new Response(
        JSON.stringify({
          error: 'Unable to download source video from Supabase Storage',
          detail: downloadError?.message || 'Empty response',
        }),
        {
          status: 404,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    if (mediaBlob.size > MAX_OPENAI_AUDIO_BYTES) {
      return new Response(
        JSON.stringify({
          error: 'Source media exceeds the 25 MB transcription upload limit',
          sizeBytes: mediaBlob.size,
          limitBytes: MAX_OPENAI_AUDIO_BYTES,
          recommendation:
            'Extract a 16 kHz mono MP3 audio track using scripts/generate-subtitles.mjs (ffmpeg) before calling transcription.',
        }),
        {
          status: 413,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Call OpenAI Whisper transcription API (auto language detection when language omitted)
    const formData = new FormData();
    const filename = objectPath.split('/').pop() || 'media.mp4';
    formData.append('file', mediaBlob, filename);
    formData.append('model', 'whisper-1');
    formData.append('response_format', 'vtt');
    if (language) {
      formData.append('language', language);
    }

    const sttResponse = await fetch('https://api.openai.com/v1/audio/transcriptions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${openaiApiKey}`,
      },
      body: formData,
    });

    if (!sttResponse.ok) {
      const errorText = await sttResponse.text();
      return new Response(
        JSON.stringify({
          error: 'Speech-to-text provider request failed',
          status: sttResponse.status,
          detail: errorText.slice(0, 500),
        }),
        {
          status: 502,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const vttContent = await sttResponse.text();
    if (!vttContent.trim().startsWith('WEBVTT')) {
      return new Response(
        JSON.stringify({
          error: 'Transcription provider did not return a valid WebVTT file',
        }),
        {
          status: 502,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Store generated WebVTT subtitle file back into Supabase Storage
    const vttBytes = new TextEncoder().encode(vttContent);
    const { error: uploadError } = await adminClient.storage
      .from(bucket)
      .upload(subtitlePath, vttBytes, {
        contentType: 'text/vtt; charset=utf-8',
        upsert: true,
      });

    if (uploadError) {
      return new Response(
        JSON.stringify({
          error: 'Failed to store generated WebVTT file in Supabase Storage',
          detail: uploadError.message,
        }),
        {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const { data: publicUrlData } = adminClient.storage
      .from(bucket)
      .getPublicUrl(subtitlePath);

    return new Response(
      JSON.stringify({
        ok: true,
        bucket,
        subtitlePath,
        publicUrl: publicUrlData.publicUrl,
        language: language || 'auto-detected',
        bytes: vttBytes.byteLength,
        generatedAt: new Date().toISOString(),
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({
        error: 'Unexpected transcription pipeline error',
        detail: err instanceof Error ? err.message : String(err),
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
