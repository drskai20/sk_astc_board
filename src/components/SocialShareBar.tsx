import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { buildWhatsAppUrl } from '../services/membership';

const LIVE_SITE_URL = 'https://drskai20.github.io/sk_astc_board/';
const SHARE_TEXT =
  'SK ASTC Board — Premier 3D Cold-Chain Device Control, Customer CRM & Real-Time Store Monitoring Platform';

export const SocialShareBar: React.FC = () => {
  const [copied, setCopied] = useState(false);

  const encodedUrl = encodeURIComponent(LIVE_SITE_URL);
  const encodedText = encodeURIComponent(SHARE_TEXT);

  const socialItems = [
    {
      name: 'WhatsApp',
      href: buildWhatsAppUrl(`${SHARE_TEXT} ${LIVE_SITE_URL}`),
      bg: 'hover:border-emerald-400/60 hover:text-emerald-400',
      svg: (
        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
          <path d="M12.04 2a9.9 9.9 0 0 0-8.52 14.95L2 22l5.2-1.36A9.9 9.9 0 1 0 12.04 2Zm5.8 14.07c-.24.68-1.4 1.3-1.95 1.38-.5.08-1.13.11-1.83-.11-.42-.13-.96-.31-1.66-.61-2.92-1.26-4.82-4.2-4.96-4.4-.15-.19-1.18-1.57-1.18-3 0-1.42.75-2.12 1.02-2.41.27-.29.58-.36.77-.36h.56c.18 0 .42-.07.66.5.24.58.83 2.02.9 2.17.07.15.12.32.02.52-.1.19-.15.32-.3.49-.15.17-.31.38-.44.51-.15.15-.3.31-.13.61.17.29.76 1.25 1.63 2.02 1.12.99 2.07 1.3 2.36 1.45.29.15.46.12.63-.07.17-.2.73-.85.92-1.14.2-.29.39-.24.66-.15.27.1 1.72.81 2.01.96.29.15.49.22.56.34.07.12.07.7-.17 1.38Z" />
        </svg>
      ),
    },
    {
      name: 'X (Twitter)',
      href: `https://twitter.com/intent/tweet?text=${encodedText}&url=${encodedUrl}`,
      bg: 'hover:border-sky-400/60 hover:text-sky-400',
      svg: (
        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
          <path d="M18.9 2H22l-6.77 7.74L23.2 22h-6.25l-4.9-6.4L6.45 22H3.34l7.24-8.28L2.8 2h6.4l4.42 5.85L18.9 2Zm-1.1 18h1.73L8.27 3.9H6.42L17.8 20Z" />
        </svg>
      ),
    },
    {
      name: 'LinkedIn',
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
      bg: 'hover:border-blue-400/60 hover:text-blue-400',
      svg: (
        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
          <path d="M6.94 8.5H3.56V19.5h3.38V8.5ZM5.25 3.5a1.96 1.96 0 1 0 0 3.92 1.96 1.96 0 0 0 0-3.92ZM20.44 13.02c0-3.25-1.74-4.76-4.05-4.76-1.87 0-2.7 1.03-3.17 1.75V8.5H9.85c.04.96 0 11 0 11h3.37v-6.14c0-.33.02-.66.12-.89.26-.66.86-1.34 1.87-1.34 1.32 0 1.85 1 1.85 2.48v5.89h3.38v-6.48Z" />
        </svg>
      ),
    },
    {
      name: 'Facebook',
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
      bg: 'hover:border-blue-500/60 hover:text-blue-500',
      svg: (
        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
          <path d="M13.5 22v-8h2.7l.4-3h-3.1V9.1c0-.87.24-1.46 1.5-1.46h1.6V4.95c-.28-.04-1.23-.12-2.34-.12-2.32 0-3.9 1.41-3.9 4.01V11H7.7v3h2.66v8h3.14Z" />
        </svg>
      ),
    },
    {
      name: 'Telegram',
      href: `https://t.me/share/url?url=${encodedUrl}&text=${encodedText}`,
      bg: 'hover:border-cyan-400/60 hover:text-cyan-400',
      svg: (
        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
          <path d="M21.94 4.19a1.2 1.2 0 0 0-1.22-.18L2.86 11.1a1.1 1.1 0 0 0 .06 2.07l4.42 1.46 1.72 5.45a.9.9 0 0 0 1.51.35l2.46-2.46 4.74 3.49a1.2 1.2 0 0 0 1.88-.72l2.9-15.46a1.2 1.2 0 0 0-.61-1.09ZM9.65 14.32l8.53-6.56-6.95 7.77-.3 3.1-1.36-4.31h.08Z" />
        </svg>
      ),
    },
    {
      name: 'Instagram',
      href: `https://www.instagram.com/?url=${encodedUrl}`,
      bg: 'hover:border-pink-400/60 hover:text-pink-400',
      svg: (
        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
          <path d="M7.5 2h9A5.5 5.5 0 0 1 22 7.5v9a5.5 5.5 0 0 1-5.5 5.5h-9A5.5 5.5 0 0 1 2 16.5v-9A5.5 5.5 0 0 1 7.5 2Zm0 2A3.5 3.5 0 0 0 4 7.5v9A3.5 3.5 0 0 0 7.5 20h9a3.5 3.5 0 0 0 3.5-3.5v-9A3.5 3.5 0 0 0 16.5 4h-9Zm9.75 1.5a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5ZM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10Zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z" />
        </svg>
      ),
    },
    {
      name: 'YouTube',
      href: `https://www.youtube.com/results?search_query=${encodedText}`,
      bg: 'hover:border-red-500/60 hover:text-red-500',
      svg: (
        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
          <path d="M21.58 7.19a2.75 2.75 0 0 0-1.94-1.95C17.93 4.8 12 4.8 12 4.8s-5.93 0-7.64.44A2.75 2.75 0 0 0 2.42 7.2 28.8 28.8 0 0 0 2 12a28.8 28.8 0 0 0 .42 4.81 2.75 2.75 0 0 0 1.94 1.95c1.71.44 7.64.44 7.64.44s5.93 0 7.64-.44a2.75 2.75 0 0 0 1.94-1.95A28.8 28.8 0 0 0 22 12a28.8 28.8 0 0 0-.42-4.81ZM10 15.1V8.9l5.2 3.1L10 15.1Z" />
        </svg>
      ),
    },
    {
      name: 'Email Share',
      href: `mailto:?subject=${encodedText}&body=${encodedText}%20-%20${encodedUrl}`,
      bg: 'hover:border-amber-400/60 hover:text-amber-400',
      svg: (
        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
          <path d="M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm0 3.2V18h16V7.2l-8 5-8-5Zm8 2.6 7.5-4.8H4.5L12 9.8Z" />
        </svg>
      ),
    },
  ];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(LIVE_SITE_URL);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      {socialItems.map((item) => (
        <a
          key={item.name}
          href={item.href}
          target="_blank"
          rel="noreferrer"
          title={`Share on ${item.name}`}
          aria-label={`Share on ${item.name}`}
          className={`flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-300 backdrop-blur-md transition duration-150 hover:-translate-y-0.5 ${item.bg}`}
        >
          {item.svg}
        </a>
      ))}
      <button
        type="button"
        onClick={handleCopy}
        title={copied ? 'Link Copied' : 'Copy Website Link'}
        aria-label={copied ? 'Link Copied' : 'Copy Website Link'}
        className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-300 backdrop-blur-md transition duration-150 hover:-translate-y-0.5 hover:border-cyan-400/60 hover:text-cyan-400"
      >
        {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
      </button>
    </div>
  );
};
