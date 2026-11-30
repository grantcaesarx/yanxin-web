import { HeartHandshake, Phone } from 'lucide-react';
import { AiAvatar } from '@/components/ai-avatar';
import { CRISIS_RESPONSE, telHref } from '@/lib/safety';

/**
 * 心理危机温和转介卡：不分析、不建议、不催促，
 * 只表达关心并给出可信赖的专业求助渠道。
 */
export function CrisisCard() {
  return (
    <div className="flex items-start gap-2.5 animate-fade-up">
      <AiAvatar size="sm" withHalo />
      <div className="min-w-0 max-w-[86%] rounded-2xl rounded-bl-md border border-brand/30 bg-card p-4 shadow-[0_10px_30px_-18px_rgb(240_101_74/0.45)]">
        <div className="flex items-center gap-2">
          <span className="grid size-7 place-items-center rounded-full bg-brand/10 text-brand">
            <HeartHandshake className="size-4" />
          </span>
          <h3 className="text-[0.95rem] font-semibold text-ink">
            {CRISIS_RESPONSE.title}
          </h3>
        </div>

        {CRISIS_RESPONSE.paragraphs.map((p) => (
          <p key={p} className="mt-3 text-[0.88rem] leading-6 text-ink/85">
            {p}
          </p>
        ))}

        <ul className="mt-3 flex flex-col gap-2">
          {CRISIS_RESPONSE.resources.map((r) => {
            const href = telHref(r.value);
            return (
              <li
                key={r.name}
                className="flex items-start gap-2.5 rounded-xl border border-gold/25 bg-cream px-3 py-2.5"
              >
                <Phone className="mt-0.5 size-3.5 shrink-0 text-gold" />
                <div className="min-w-0">
                  <p className="text-[0.82rem] font-semibold text-ink">{r.name}</p>
                  <p className="text-[0.82rem] text-brand">
                    {href ? (
                      <a href={href} className="underline decoration-brand/30 underline-offset-2">
                        {r.value}
                      </a>
                    ) : (
                      r.value
                    )}
                  </p>
                  <p className="text-[0.72rem] text-muted-foreground">{r.note}</p>
                </div>
              </li>
            );
          })}
        </ul>

        <p className="mt-3 text-[0.85rem] leading-6 text-ink/85">
          {CRISIS_RESPONSE.closing}
        </p>
      </div>
    </div>
  );
}