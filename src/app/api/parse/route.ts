import mammoth from "mammoth";
import { extractText, getDocumentProxy } from "unpdf";

const MAX_BYTES = 5 * 1024 * 1024;

export async function POST(req: Request) {
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return Response.json({ error: "No file uploaded." }, { status: 400 });
  if (file.size > MAX_BYTES) return Response.json({ error: "File is larger than 5 MB." }, { status: 413 });

  const name = file.name.toLowerCase();
  const buf = new Uint8Array(await file.arrayBuffer());
  try {
    let text = "";
    if (name.endsWith(".pdf")) {
      const pdf = await getDocumentProxy(buf);
      const out = await extractText(pdf, { mergePages: true });
      text = out.text as string;
    } else if (name.endsWith(".docx")) {
      text = (await mammoth.extractRawText({ buffer: Buffer.from(buf) })).value;
    } else if (name.endsWith(".txt") || name.endsWith(".md")) {
      text = new TextDecoder().decode(buf);
    } else {
      return Response.json({ error: "Use PDF, DOCX or TXT." }, { status: 415 });
    }
    text = text.replace(/\r/g, "").replace(/[ \t]+\n/g, "\n").trim();
    if (text.length < 20)
      return Response.json({ error: "No readable text found (scanned PDF?). Paste the text instead." }, { status: 422 });
    return Response.json({ fileName: file.name, text });
  } catch {
    return Response.json({ error: "Could not read this file." }, { status: 422 });
  }
}
