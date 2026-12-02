import { ArrowUpRight } from 'lucide-react';
import { destination } from '@/lib/account/service';
export const metadata = { title: 'Sign in · EverestQ Qknow' };
export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const query = await searchParams,
    next = destination(query.next);
  return (
    <main className="q-login">
      <header>
        <a href="https://www.everestqai.com">
          <img src="/brand/everestq.webp" width="34" height="34" alt="" />
          EverestQ
        </a>
        <span>Qknow</span>
      </header>
      <section className="q-login-card">
        <div className="q-login-copy">
          <span className="q-kicker">EverestQ Qknow</span>
          <h1>A workspace for your research.</h1>
          <p>
            Ask a question, follow the sources, and keep your findings together
            in your EverestQ account.
          </p>
          <a
            className="q-action"
            href={
              '/api/account/start' +
              (next !== '/' ? '?next=' + encodeURIComponent(next) : '')
            }
          >
            Continue with Google <ArrowUpRight size={16} aria-hidden="true" />
          </a>
          <small>New to EverestQ? This also creates your account.</small>
          {query.error && (
            <p role="alert">
              {query.error === 'unavailable'
                ? 'The account service is temporarily unavailable. Please try again.'
                : 'Your sign-in expired. Continue with Google to try again.'}
            </p>
          )}
        </div>
        <img
          className="q-login-art"
          src="/brand/qknow-research.webp"
          alt="An open copper-colored paper drawer holding ivory index cards"
        />
      </section>
      <footer>
        <a href="https://www.everestqai.com/products">
          All EverestQ products <ArrowUpRight size={14} aria-hidden="true" />
        </a>
        <a href="https://www.everestqai.com/legal/privacy">Privacy</a>
      </footer>
    </main>
  );
}
