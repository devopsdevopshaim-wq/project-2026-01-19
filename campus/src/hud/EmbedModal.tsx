'use client';
import { useEffect, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { ExternalLink, Info, LoaderCircle, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useCampus } from '@/store/useCampus';

/**
 * Live site inside the campus. Cross-origin pages give no reliable signal when they
 * refuse to be framed, so we show an honest hint and a one-click "open in new tab".
 */
export default function EmbedModal() {
  const embed = useCampus((s) => s.embed);
  const [loaded, setLoaded] = useState(false);
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    setLoaded(false);
    setSlow(false);
    if (!embed) return;
    const t = setTimeout(() => setSlow(true), 6000);
    return () => clearTimeout(t);
  }, [embed]);

  return (
    <Dialog.Root open={!!embed} onOpenChange={(o) => !o && useCampus.getState().openEmbed(null)}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm" />
        <Dialog.Content
          className="glass fixed inset-2 z-50 flex flex-col overflow-hidden rounded-2xl sm:inset-6"
          aria-describedby={undefined}
          dir="rtl"
        >
          <header className="flex items-center gap-2 border-b border-white/10 p-2 ps-4">
            <Dialog.Title className="min-w-0 flex-1 truncate text-sm font-bold">{embed?.title}</Dialog.Title>
            {embed && (
              <Button variant="outline" size="sm" onClick={() => window.open(embed.url, '_blank', 'noopener')}>
                <ExternalLink />
                <span className="max-sm:hidden">פתח בלשונית חדשה</span>
              </Button>
            )}
            <Dialog.Close asChild>
              <Button variant="ghost" size="iconSm" aria-label="סגור">
                <X />
              </Button>
            </Dialog.Close>
          </header>
          {slow && !loaded && (
            <p className="flex items-center gap-2 bg-amber-500/10 px-4 py-2 text-xs text-amber-200">
              <Info className="size-3.5 shrink-0" />
              לוקח זמן לטעון. אם המסך נשאר ריק, ייתכן שהאתר חוסם הטמעה: פתח אותו בלשונית חדשה.
            </p>
          )}
          <div className="relative flex-1 bg-white">
            {!loaded && (
              <div className="absolute inset-0 grid place-items-center bg-[#0a1020]">
                <LoaderCircle className="size-8 animate-spin text-sky-400" />
              </div>
            )}
            {embed && (
              <iframe
                key={embed.url}
                src={embed.url}
                title={embed.title}
                onLoad={() => setLoaded(true)}
                className="size-full border-0"
                allow="fullscreen; clipboard-write"
                referrerPolicy="no-referrer-when-downgrade"
              />
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
