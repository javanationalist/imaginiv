/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  Compass,
  UserCheck,
  Eye,
  Hand,
  Briefcase,
  Share2,
  Globe2,
  Heart,
  Clock,
  Scissors,
  Table,
  Search,
  BookOpen,
  Film,
} from 'lucide-react';
import { PageShell } from '../components/common/PageShell';
import { PageTitle } from '../components/common/PageTitle';

export interface TenetPoint {
  id: number;
  number: string;
  title: string;
  icon: React.ReactNode;
  category: 'Mindset' | 'Process' | 'Network' | 'Craft';
  nafaConcept: string;
  alfanAction: string;
  summaryTag: string;
  accentColor: string;
}

export const CREATIVE_TENETS_DATA: TenetPoint[] = [
  {
    id: 1,
    number: '01',
    title: 'Steal Like an Artist',
    icon: <Compass className="w-4 h-4 text-[#9A3B16]" strokeWidth={1.75} />,
    category: 'Mindset',
    nafaConcept:
      'Creative ideas rarely come completely from scratch. Creators learn from other works, references, their surroundings, and other people, then transform them into something different. What matters is not copying, but understanding and developing those references.',
    alfanAction:
      'Deconstruct your favorite films: analyze camera movements, editing rhythm, and narrative structure. Adapt the core techniques into your own story rather than just copying the visuals.',
    summaryTag: 'Deconstruct & Adapt',
    accentColor: '',
  },
  {
    id: 2,
    number: '02',
    title: "Don't Wait Until You Know Who You Are",
    icon: <UserCheck className="w-4 h-4 text-[#9A3B16]" strokeWidth={1.75} />,
    category: 'Mindset',
    nafaConcept:
      "We don't have to know exactly what kind of creator we are before we start creating. Instead, through the process of creating, we can discover our own style and identity.",
    alfanAction:
      "Don't wait for a signature style. Replicate scenes or color grading from creators you admire. The imperfections in your attempts are where your unique style actually begins.",
    summaryTag: 'Identity Through Action',
    accentColor: '',
  },
  {
    id: 3,
    number: '03',
    title: 'Make the Work You Want to See',
    icon: <Eye className="w-4 h-4 text-[#9A3B16]" strokeWidth={1.75} />,
    category: 'Craft',
    nafaConcept:
      "Don't always follow what already exists. Create something that you personally want to see, hear, or use. This desire can lead to ideas that feel more personal and interesting.",
    alfanAction:
      'Write the book you want to read, make the film you want to watch. Focus on projects that excite you personally rather than chasing temporary market trends.',
    summaryTag: 'Personal Obsession',
    accentColor: '',
  },
  {
    id: 4,
    number: '04',
    title: 'Use Your Hands, Don’t Just Think',
    icon: <Hand className="w-4 h-4 text-[#9A3B16]" strokeWidth={1.75} />,
    category: 'Craft',
    nafaConcept:
      'Creativity is not only about thinking. Ideas can develop when we try them directly through activities such as drawing, writing, sketching, taking photos, or creating prototypes.',
    alfanAction:
      'Move away from the screen. Sketch storyboards on paper, handle physical props, or experiment with tactile sound. Physical engagement sparks mental breakthroughs.',
    summaryTag: 'Tactile Prototyping',
    accentColor: '',
  },
  {
    id: 5,
    number: '05',
    title: 'Side Projects and Hobbies Are Important',
    icon: <Briefcase className="w-4 h-4 text-[#9A3B16]" strokeWidth={1.75} />,
    category: 'Process',
    nafaConcept:
      'Hobbies and side projects can be a place to experiment without pressure. They can lead to new skills, ideas, or career opportunities in the creative industry.',
    alfanAction:
      'Treat hobbies as play spaces without client expectations. Experimenting without fear of failure often generates your most innovative creative breakthroughs.',
    summaryTag: 'Pressure-Free Play',
    accentColor: '',
  },
  {
    id: 6,
    number: '06',
    title: 'Do Good Work and Share It',
    icon: <Share2 className="w-4 h-4 text-[#9A3B16]" strokeWidth={1.75} />,
    category: 'Network',
    nafaConcept:
      'Creators should not only make good work but also show it to other people. By sharing the process and the results, we can build an audience, relationships, and work opportunities.',
    alfanAction:
      'Post your raw behind-the-scenes, test footage, and finished cuts online. Building in public invites feedback, collaborators, and appreciation.',
    summaryTag: 'Share the Process',
    accentColor: '',
  },
  {
    id: 7,
    number: '07',
    title: 'Don’t Be Too Dependent on Location',
    icon: <Globe2 className="w-4 h-4 text-[#9A3B16]" strokeWidth={1.75} />,
    category: 'Network',
    nafaConcept:
      'Creativity does not have to come from a specific city or place. The internet allows creators to connect with people from different places and build networks without having to be in the same location.',
    alfanAction:
      'Leverage digital communities and remote collaboration. You don’t need to be in Hollywood or a creative capital to produce world-class work.',
    summaryTag: 'Global Connectivity',
    accentColor: '',
  },
  {
    id: 8,
    number: '08',
    title: 'Build Good Relationships',
    icon: <Heart className="w-4 h-4 text-[#9A3B16]" strokeWidth={1.75} />,
    category: 'Network',
    nafaConcept:
      'In the creative industry, communication skills and maintaining good relationships are very important. The author emphasizes being kind, following people who can provide inspiration, and building a supportive environment.',
    alfanAction:
      'Be a joy to work with. Treat collaborators, crew, and clients with genuine respect. Professional kindness builds lasting word-of-mouth networks.',
    summaryTag: 'Kindness & Respect',
    accentColor: '',
  },
  {
    id: 9,
    number: '09',
    title: 'Discipline Beats Waiting for Inspiration',
    icon: <Clock className="w-4 h-4 text-[#9A3B16]" strokeWidth={1.75} />,
    category: 'Process',
    nafaConcept:
      'Creativity does not mean always waiting for the right mood. Creating a schedule, working regularly, documenting the process, and staying consistent little by little can produce great work in the long run.',
    alfanAction:
      'Establish daily creative habits regardless of mood. Consistency beats fleeting bursts of inspiration every single time.',
    summaryTag: 'Daily Discipline',
    accentColor: '',
  },
  {
    id: 10,
    number: '10',
    title: 'Creativity Means Knowing What to Remove',
    icon: <Scissors className="w-4 h-4 text-[#9A3B16]" strokeWidth={1.75} />,
    category: 'Craft',
    nafaConcept:
      'Creativity is not only about adding many things to a work, but also about choosing what needs to be removed. Limitations can actually help us stay focused and find creative solutions.',
    alfanAction:
      'Edit ruthlessly. Cut unnecessary scenes, simplify visual compositions, and omit fluff. Subtraction sharpens the emotional core of your message.',
    summaryTag: 'Ruthless Subtraction',
    accentColor: '',
  },
];

export const META_DESCRIPTION =
  'Explore 10 essential creative tenets by Nafa Nafisah and ALFAN. Master film analysis, tactile craft, discipline, and ruthless editing for impactful media.';
export const PAGE_TAGS = [
  '#CreativeProcess',
  '#FilmCraft',
  '#StealLikeAnArtist',
  '#TactileDesign',
  '#DisciplineOverInspiration',
];

/**
 * Data-fetching stub ready to connect to the database later.
 */
export const useFetchTenets = () => {
  return { tenets: CREATIVE_TENETS_DATA, loading: false };
};

export const TenCreativePage: React.FC = () => {
  const { tenets } = useFetchTenets();
  const [activeTab, setActiveTab] = useState<'all' | 'table' | 'nafa' | 'alfan'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  useEffect(() => {
    document.title = '10 Creative Tenets – Nafa Nafisah & ALFAN | Imaginiv';

    let metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) {
      metaDesc.setAttribute('content', META_DESCRIPTION);
    } else {
      metaDesc = document.createElement('meta');
      metaDesc.setAttribute('name', 'description');
      metaDesc.setAttribute('content', META_DESCRIPTION);
      document.head.appendChild(metaDesc);
    }
  }, []);

  const categories = ['All', 'Mindset', 'Craft', 'Process', 'Network'];

  const filteredTenets = tenets.filter((item) => {
    const matchesCategory = selectedCategory === 'All' || item.category === selectedCategory;
    const matchesSearch =
      item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.nafaConcept.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.alfanAction.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.summaryTag.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  return (
    <PageShell>
      {/* 1. Editorial Masthead */}
      <PageTitle
        title="Being Creative: 10 Main Points"
        subtitle="A dual-perspective studio monograph pairing foundational creative philosophy with practical cinema and production craft."
        categoryTag="Creative Manifesto"
      />

      {/* 2. Thesis Lead Band */}
      <section className="mb-10 p-6 sm:p-8 bg-[#FCF9F3] rounded-xl border border-[#DFD2BD]">
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#9A3B16] mb-3">
          <span>Dual Perspective Study</span>
          <span className="text-[#C8B79E]" aria-hidden="true">
            &middot;
          </span>
          <span className="text-[#7E6248]">Nafa Nafisah B.t &amp; ALFAN</span>
        </div>
        <h2 className="font-display text-xl sm:text-2xl md:text-[1.75rem] font-medium text-[#1F130A] tracking-[-0.015em] leading-[1.2]">
          Transforming Reference into Original Work
        </h2>
        <p className="font-serif text-base sm:text-lg text-[#593E28] mt-2.5 max-w-3xl leading-[1.65]">
          Creativity is not waiting for raw lightning; it is an active studio practice of deconstructing great works, thinking with your hands, sharing unfinished process, and subtracting until only the essential remains.
        </p>
      </section>

      {/* 3. Filter & View Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 mb-8 border-b border-[#DFD2BD]">
        {/* View Switcher */}
        <div className="inline-flex p-1 bg-[#EFE6D5] rounded-lg border border-[#DFD2BD] self-start">
          <button
            type="button"
            onClick={() => setActiveTab('all')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-semibold tracking-wide transition-colors cursor-pointer ${
              activeTab === 'all'
                ? 'bg-[#1F130A] text-[#FCF9F3]'
                : 'text-[#593E28] hover:text-[#1F130A]'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Cards View</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('table')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-semibold tracking-wide transition-colors cursor-pointer ${
              activeTab === 'table'
                ? 'bg-[#1F130A] text-[#FCF9F3]'
                : 'text-[#593E28] hover:text-[#1F130A]'
            }`}
          >
            <Table className="w-3.5 h-3.5" />
            <span>Comparison Matrix</span>
          </button>
        </div>

        {/* Category Filter + Search */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="flex flex-wrap items-center gap-1">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-[#9A3B16] text-[#FCF9F3]'
                    : 'bg-[#FCF9F3] text-[#593E28] border border-[#DFD2BD] hover:border-[#B69F82] hover:text-[#1F130A]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="relative sm:w-56">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#8A6D53] pointer-events-none" />
            <input
              type="text"
              placeholder="Search tenets..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-[#FCF9F3] rounded-lg border border-[#D5C5AC] text-xs font-medium text-[#1F130A] placeholder-[#8A6D53] focus:outline-none focus:border-[#9A3B16] transition-colors"
            />
          </div>
        </div>
      </div>

      {/* 4. Monograph Cards View */}
      {activeTab === 'all' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8 mb-14">
          {filteredTenets.map((item) => (
            <article
              key={item.id}
              className="motion-reveal motion-hover-lift bg-[#FCF9F3] rounded-xl border border-[#DFD2BD] p-6 sm:p-7 flex flex-col justify-between transition-colors duration-200 hover:border-[#B89F7D]"
            >
              <div>
                {/* Top Index Bar */}
                <div className="flex items-baseline justify-between gap-4 pb-4 mb-5 border-b border-[#EAE0CE]">
                  <div className="flex items-center gap-3">
                    <span className="font-display text-3xl sm:text-4xl font-normal text-[#9A3B16] tabular-nums leading-none">
                      {item.number}
                    </span>
                    <span className="text-[#9A3B16]/80" aria-hidden="true">
                      {item.icon}
                    </span>
                  </div>
                  <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#7E6248]">
                    {item.category}
                  </span>
                </div>

                {/* Principle Title */}
                <h3 className="font-display text-xl sm:text-2xl font-medium text-[#1F130A] tracking-[-0.015em] leading-[1.22] mb-5">
                  {item.title}
                </h3>

                {/* Perspective 1: Nafa Nafisah */}
                <div className="mb-5">
                  <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#7E6248] mb-2">
                    <BookOpen className="w-3.5 h-3.5 text-[#9A3B16]" />
                    <span>Nafa Nafisah B.t &mdash; Core Concept</span>
                  </div>
                  <p className="text-sm text-[#3B2818] leading-[1.7]">
                    {item.nafaConcept}
                  </p>
                </div>

                {/* Perspective 2: ALFAN */}
                <div className="p-4 rounded-lg bg-[#F4EDE0] border border-[#E4D7C3]">
                  <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#9A3B16] mb-2">
                    <Film className="w-3.5 h-3.5" />
                    <span>ALFAN &mdash; Film &amp; Media Action</span>
                  </div>
                  <p className="text-sm text-[#1F130A] leading-[1.7]">
                    {item.alfanAction}
                  </p>
                </div>
              </div>

              {/* Footer Takeaway */}
              <div className="mt-6 pt-4 border-t border-[#EAE0CE] flex items-center justify-between gap-4">
                <span className="text-xs font-serif italic text-[#7E6248]">
                  Key Takeaway
                </span>
                <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[#1F130A]">
                  {item.summaryTag}
                </span>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* 5. Comparative Matrix Table */}
      {(activeTab === 'table' || activeTab === 'all') && (
        <section className="motion-reveal mb-14">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#9A3B16] mb-1">
                Synthesis Table
              </p>
              <h3 className="font-display text-xl sm:text-2xl font-medium text-[#1F130A]">
                Tenets Comparative Matrix
              </h3>
            </div>
            <span className="text-xs text-[#7E6248] sm:hidden">
              Swipe horizontally to inspect all columns
            </span>
          </div>

          <div className="w-full overflow-x-auto rounded-xl border border-[#DFD2BD] bg-[#FCF9F3]">
            <table className="w-full min-w-[740px] border-collapse text-left">
              <thead>
                <tr className="bg-[#1D1109] text-[#F5EFE6] border-b border-[#342012]">
                  <th className="py-3.5 px-4 font-semibold text-[11px] uppercase tracking-[0.15em] w-14 text-center">
                    #
                  </th>
                  <th className="py-3.5 px-4 font-semibold text-[11px] uppercase tracking-[0.15em] w-52">
                    Tenet Principle
                  </th>
                  <th className="py-3.5 px-4 font-semibold text-[11px] uppercase tracking-[0.15em]">
                    Nafa Nafisah B.t (Core Concept)
                  </th>
                  <th className="py-3.5 px-4 font-semibold text-[11px] uppercase tracking-[0.15em]">
                    ALFAN (Film / Practical Action)
                  </th>
                  <th className="py-3.5 px-4 font-semibold text-[11px] uppercase tracking-[0.15em] w-40">
                    Key Takeaway
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6DAC6] text-xs sm:text-sm">
                {filteredTenets.map((item, idx) => (
                  <tr
                    key={item.id}
                    className={
                      idx % 2 === 0
                        ? 'bg-[#FCF9F3] hover:bg-[#F3EBDD]/70 transition-colors'
                        : 'bg-[#F8F3E9] hover:bg-[#F3EBDD]/70 transition-colors'
                    }
                  >
                    <td className="py-4 px-4 font-display text-base text-[#9A3B16] tabular-nums text-center align-top">
                      {item.number}
                    </td>
                    <td className="py-4 px-4 align-top">
                      <div className="font-display font-medium text-[#1F130A] text-base leading-snug">
                        {item.title}
                      </div>
                      <span className="inline-block mt-1 text-[10px] uppercase tracking-[0.15em] font-semibold text-[#7E6248]">
                        {item.category}
                      </span>
                    </td>
                    <td className="py-4 px-4 text-[#3B2818] leading-relaxed align-top">
                      {item.nafaConcept}
                    </td>
                    <td className="py-4 px-4 text-[#1F130A] leading-relaxed align-top">
                      {item.alfanAction}
                    </td>
                    <td className="py-4 px-4 align-top">
                      <span className="text-xs font-semibold uppercase tracking-[0.1em] text-[#9A3B16]">
                        {item.summaryTag}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* 6. Editorial Colophon */}
      <footer className="motion-reveal mt-12 pt-8 border-t border-[#DFD2BD] flex flex-col md:flex-row items-start justify-between gap-6 text-xs text-[#593E28]">
        <div className="max-w-xl">
          <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#8A6D53] mb-1.5">
            Abstract
          </div>
          <p className="leading-relaxed text-[#593E28]">{META_DESCRIPTION}</p>
        </div>

        <div className="md:text-right">
          <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#8A6D53] mb-1.5">
            Index Topics
          </div>
          <div className="flex flex-wrap md:justify-end items-center gap-x-2.5 gap-y-1 text-xs font-medium text-[#7E6248]">
            {PAGE_TAGS.map((tag, idx) => (
              <React.Fragment key={tag}>
                <span>{tag}</span>
                {idx < PAGE_TAGS.length - 1 && (
                  <span className="text-[#C8B79E]" aria-hidden="true">
                    &middot;
                  </span>
                )}
              </React.Fragment>
            ))}
          </div>
        </div>
      </footer>
    </PageShell>
  );
};
