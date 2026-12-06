'use client';
import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, MessageSquareText } from '@/components/brand/Icons';
import { defaultValue, type Mode, type Sector } from '@/lib/sectors/catalog';
import { sectorPlaybooks } from '@/lib/sectors/playbooks';
import { SourceLogo } from './SourceBadge';

function stepHref(
  s: Sector,
  toolId: string,
  values: Record<string, string> = {},
) {
  const mode: Mode | undefined = s.modes.find((m) => m.id === toolId);
  if (!mode) return '/sectors/' + s.slug;
  const params = new URLSearchParams({
    tool: mode.id,
    ...Object.fromEntries(mode.fields.map((f) => [f.key, defaultValue(f)])),
    ...values,
  });
  return '/sectors/' + s.slug + '?' + params.toString();
}

export default function SectorPlaybooks({ sector }: { sector: Sector }) {
  const data = sectorPlaybooks[sector.slug];
  const [tab, setTab] = useState<'workflows' | 'glossary' | 'prompts'>(
    'workflows',
  );
  const [termFilter, setTermFilter] = useState('');
  if (!data) return null;

  const clean = termFilter.trim().toLowerCase();
  const filteredGlossary = data.glossary.filter(
    (g) =>
      !clean ||
      g.term.toLowerCase().includes(clean) ||
      g.meaning.toLowerCase().includes(clean),
  );

  return (
    <section
      className="qs-playbooks"
      aria-label={sector.name + ' workflows, glossary and deep briefings'}
    >
      <div className="qs-intel-head">
        <div>
          <p className="qs-kicker">Analyst playbooks & glossary</p>
          <h2>Step-by-step workflows, terminology & AI deep dives</h2>
          <p className="qs-muted">
            Follow multi-tool verification playbooks, decode technical terms and
            launch source-grounded Qknows research briefings.
          </p>
        </div>
        <div
          className="qs-intel-tabs"
          role="tablist"
          aria-label="Playbook sections"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'workflows'}
            className={tab === 'workflows' ? 'qs-tab-active' : ''}
            onClick={() => setTab('workflows')}
          >
            Workflows ({data.workflows.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'glossary'}
            className={tab === 'glossary' ? 'qs-tab-active' : ''}
            onClick={() => setTab('glossary')}
          >
            Glossary ({data.glossary.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'prompts'}
            className={tab === 'prompts' ? 'qs-tab-active' : ''}
            onClick={() => setTab('prompts')}
          >
            Qknows Deep Briefings ({data.aiPrompts.length})
          </button>
        </div>
      </div>

      {tab === 'workflows' && (
        <div className="qs-workflow-grid">
          {data.workflows.map((wf) => (
            <article key={wf.name} className="qs-workflow-card">
              <h3>{wf.name}</h3>
              <p className="qs-muted">{wf.goal}</p>
              <ol className="qs-workflow-steps">
                {wf.steps.map((step, i) => {
                  const target = sector.modes.find((m) => m.id === step.tool);
                  return (
                    <li key={step.title}>
                      <span className="qs-step-num">{i + 1}</span>
                      <div>
                        <Link
                          href={stepHref(sector, step.tool, step.values)}
                          className="qs-step-link"
                        >
                          {target && (
                            <SourceLogo source={target.source} size={15} />
                          )}
                          <strong>{step.title}</strong>
                          <ArrowRight size={13} />
                        </Link>
                        <p>{step.detail}</p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </article>
          ))}
        </div>
      )}

      {tab === 'glossary' && (
        <div className="qs-glossary-wrap">
          <input
            type="search"
            className="qs-glossary-search"
            placeholder={'Filter ' + sector.name.toLowerCase() + ' terms…'}
            aria-label="Filter glossary terms"
            value={termFilter}
            onChange={(e) => setTermFilter(e.target.value)}
          />
          <dl className="qs-glossary-grid">
            {filteredGlossary.map((g) => (
              <div key={g.term} className="qs-glossary-item">
                <dt>{g.term}</dt>
                <dd>{g.meaning}</dd>
              </div>
            ))}
          </dl>
          {!filteredGlossary.length && (
            <p className="qs-muted">No glossary terms match “{termFilter}”.</p>
          )}
        </div>
      )}

      {tab === 'prompts' && (
        <div className="qs-prompt-grid">
          {data.aiPrompts.map((item) => (
            <a
              key={item.label}
              className="qs-prompt-card"
              href={'/?' + new URLSearchParams({ q: item.prompt }).toString()}
            >
              <div className="qs-prompt-head">
                <MessageSquareText size={16} />
                <strong>{item.label}</strong>
              </div>
              <p>{item.prompt}</p>
              <span className="qs-open">
                Run in Qknows Chat <ArrowRight size={14} />
              </span>
            </a>
          ))}
        </div>
      )}
    </section>
  );
}
