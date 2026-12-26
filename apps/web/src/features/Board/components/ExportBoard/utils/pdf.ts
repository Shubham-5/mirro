/** The PDF format allows pages up to 200 inches, which is 14,400 points. */
const LONGEST_SIDE_PT = 14_400;
const POINTS_PER_BOARD_UNIT = 0.75;

type JpegPage = { jpeg: Blob; pixelWidth: number; pixelHeight: number; w: number; h: number };

/**
 * A PDF with one page that is filled by a JPEG. A PDF is a list of numbered objects, followed by
 * a table with the byte position of each, so we count bytes while writing.
 */
export function createPdf({ jpeg, pixelWidth, pixelHeight, w, h }: JpegPage): Blob {
  const scale = Math.min(POINTS_PER_BOARD_UNIT, LONGEST_SIDE_PT / Math.max(w, h));
  const width = (w * scale).toFixed(2);
  const height = (h * scale).toFixed(2);
  // Stretches the image, which is one unit wide and high, over the page.
  const draw = `${width} 0 0 ${height} 0 0 cm /Board Do`;

  const parts: Array<string | Blob> = [];
  const positions: number[] = [];
  let size = 0;
  const write = (part: string | Blob) => {
    parts.push(part);
    // Everything we write as text is ASCII, where one character is one byte.
    size += typeof part === 'string' ? part.length : part.size;
  };
  const writeObject = (...content: Array<string | Blob>) => {
    positions.push(size);
    write(`${positions.length} 0 obj\n`);
    content.forEach(write);
    write('\nendobj\n');
  };

  write('%PDF-1.4\n');
  writeObject('<< /Type /Catalog /Pages 2 0 R >>');
  writeObject('<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  writeObject(
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] `,
    '/Contents 4 0 R /Resources << /XObject << /Board 5 0 R >> >> >>',
  );
  writeObject(`<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`);
  writeObject(
    `<< /Type /XObject /Subtype /Image /Width ${pixelWidth} /Height ${pixelHeight} `,
    '/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode ',
    `/Length ${jpeg.size} >>\nstream\n`,
    jpeg,
    '\nendstream',
  );

  const tablePosition = size;
  const rows = positions.map((position) => `${String(position).padStart(10, '0')} 00000 n \n`);
  write(`xref\n0 ${positions.length + 1}\n0000000000 65535 f \n${rows.join('')}`);
  write(`trailer\n<< /Size ${positions.length + 1} /Root 1 0 R >>\n`);
  write(`startxref\n${tablePosition}\n%%EOF\n`);
  return new Blob(parts, { type: 'application/pdf' });
}
