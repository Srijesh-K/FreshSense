import type { NavTarget } from './TopBar';

interface FooterProps {
  onNavigate: (target: NavTarget) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-[1280px] flex-col gap-4 px-4 py-8 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div>
          <span className="font-display font-semibold text-slate-900">Verdant Lens</span>
          <span className="mx-2" aria-hidden="true">
            ·
          </span>
          <span>Visual estimates only — not a microbiological food-safety guarantee.</span>
        </div>

        <div className="flex items-center gap-5">
          {(['inspect', 'analytics', 'history', 'methodology'] as NavTarget[]).map((id) => (
            <a
              key={id}
              href={`#${id}`}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(id);
              }}
              className="capitalize text-slate-600 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              {id}
            </a>
          ))}
        </div>
      </div>
    </footer>
  );
}
