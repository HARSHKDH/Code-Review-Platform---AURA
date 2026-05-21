// eslint-disable-next-line @typescript-eslint/no-var-requires
const htmlPdf = require('html-pdf-node') as {
  generatePdf: (file: { content: string }, options: Record<string, unknown>, cb: (err: Error | null, buffer: Buffer) => void) => void;
};

export async function generatePdf(html: string): Promise<Buffer> {
  const file = { content: html };
  const options = {
    format: 'A4',
    printBackground: true,
    margin: { top: '20mm', bottom: '20mm', left: '15mm', right: '15mm' },
  };

  return new Promise((resolve, reject) => {
    htmlPdf.generatePdf(file, options, (err: Error | null, buffer: Buffer) => {
      if (err) reject(err);
      else resolve(buffer);
    });
  });
}
