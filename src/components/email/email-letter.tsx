import { parseEmailBody } from '@/lib/email-body';

/**
 * A sent email drawn as the template's letter - logo top left, then the body
 * line by line with signatures as images. Same layout as the template PDF.
 */
export function EmailLetter({ body }: { body: string }) {
  const lines = parseEmailBody(body);

  return (
    <div className="mx-auto w-full max-w-[794px] bg-white p-8 text-black shadow-sm">
      <img src="/logo.png" alt="Logo" className="ml-5 h-[46px] w-[150px] object-contain" />
      <div className="m-2.5 p-2.5 text-[15px] leading-relaxed">
        {lines.map((segments, i) => (
          <div key={i} className="mb-1.5 min-h-[1.5em] text-justify">
            {segments.map((segment, j) => {
              if (segment.type === 'image') {
                return (
                  <img
                    key={j}
                    src={segment.src}
                    alt="Signature"
                    className="my-2.5 block h-[60px] w-[120px] object-contain"
                  />
                );
              }
              if (segment.type === 'link') {
                return (
                  <a
                    key={j}
                    href={segment.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="break-all text-blue-700 underline"
                  >
                    {segment.text}
                  </a>
                );
              }
              return (
                <span key={j} className="whitespace-pre-wrap">
                  {segment.value}
                </span>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
