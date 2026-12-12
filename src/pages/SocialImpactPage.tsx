/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { PageShell } from '../components/common/PageShell';
import { PageTitle } from '../components/common/PageTitle';
import { SocialImpactArticle } from '../components/socialImpact/SocialImpactArticle';
import {
  DEFAULT_SOCIAL_IMPACT_CONTENT,
  cloneSocialImpactContent,
} from '../data/socialImpactDefault';
import { socialImpactService } from '../services/socialImpactService';
import { SocialImpactContent } from '../types';

export const SocialImpactPage: React.FC = () => {
  const [content, setContent] = useState<SocialImpactContent>(() =>
    cloneSocialImpactContent(DEFAULT_SOCIAL_IMPACT_CONTENT)
  );

  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'Social Impact | Imaginiv';

    let isMounted = true;
    socialImpactService.getContent().then((res) => {
      if (isMounted && res.content) {
        setContent(res.content);
      }
    });

    return () => {
      isMounted = false;
      document.title = previousTitle;
    };
  }, []);

  return (
    <PageShell
      className="!pt-3 sm:!pt-5"
      topBar={<PageTitle title="Social Impact" />}
      parchmentClassName="!bg-[#F4ECDD] !shadow-none !rounded-[16px] p-5 sm:p-8 lg:p-10"
    >
      <SocialImpactArticle content={content} />
    </PageShell>
  );
};
