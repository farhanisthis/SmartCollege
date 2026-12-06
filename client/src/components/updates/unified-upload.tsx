import { useRef, useState } from "react";
import { Loader2, Paperclip, Send, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

const maxFiles = 5;
const maxBytes = 50 * 1024 * 1024;
const extensions = [".pdf", ".doc", ".docx", ".ppt", ".pptx", ".jpg", ".jpeg", ".png", ".bmp", ".txt"];

function validateFiles(current: File[], additions: File[]) {
  const files = [...current];
  const errors: string[] = [];
  for (const file of additions) {
    if (files.length >= maxFiles) {
      errors.push(`You can attach up to ${maxFiles} files.`);
      break;
    }
    if (file.size > maxBytes) {
      errors.push(`${file.name} exceeds 50 MB.`);
    } else if (!extensions.some((extension) => file.name.toLowerCase().endsWith(extension))) {
      errors.push(`${file.name} has an unsupported file type.`);
    } else {
      files.push(file);
    }
  }
  return { files, errors };
}

interface UnifiedUploadProps {
  onSubmit: (data: { contextText: string; files: File[] }) => Promise<unknown>;
  onCancel: () => void;
  preloadedFiles?: File[];
  isLoading: boolean;
}

export function UnifiedUpload({ onSubmit, onCancel, preloadedFiles = [], isLoading }: UnifiedUploadProps) {
  const [contextText, setContextText] = useState("");
  const [attachments, setAttachments] = useState(() => validateFiles([], preloadedFiles));
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const { files, errors } = attachments;
  const canSubmit = !isLoading && Boolean(contextText.trim() || files.length);

  function addFiles(list: FileList) {
    const additions = Array.from(list);
    if (!isLoading) setAttachments(({ files }) => validateFiles(files, additions));
  }

  return (
    <form onSubmit={(event) => {
      event.preventDefault();
      if (canSubmit) void onSubmit({ contextText: contextText.trim(), files }).catch(() => {});
    }}>
      <div className="space-y-4 px-5 py-4 sm:px-6">
        <div className="space-y-2">
          <Label htmlFor="contextText">Message</Label>
          <Textarea id="contextText" rows={3} className="min-h-24 rounded-lg bg-background"
            placeholder="What should your class know?" value={contextText} disabled={isLoading}
            onChange={(event) => setContextText(event.target.value)} />
        </div>
        <div className="space-y-2">
          <input ref={input} type="file" multiple accept={extensions.join(",")} className="hidden"
            disabled={isLoading} onChange={(event) => {
              if (event.target.files) addFiles(event.target.files);
              event.target.value = "";
            }} />
          <button type="button" disabled={isLoading} onClick={() => input.current?.click()}
            className={cn("flex w-full items-center gap-3 rounded-lg border border-dashed px-3 py-2.5 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50",
              dragging ? "border-primary bg-primary/10" : "bg-muted/40 hover:border-primary/60 hover:bg-muted")}
            onDragOver={(event) => { event.preventDefault(); event.stopPropagation(); if (!isLoading) setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => { event.preventDefault(); event.stopPropagation(); setDragging(false); addFiles(event.dataTransfer.files); }}>
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-primary/10 text-primary"><Paperclip size={17} aria-hidden="true" /></span>
            <span className="min-w-0">
              <span className="block text-sm font-medium">Attach files</span>
              <span className="block text-xs text-muted-foreground">Browse or drop up to {maxFiles} files · 50 MB each</span>
            </span>
          </button>
          {errors.length > 0 && <ul role="alert" className="space-y-1 break-words text-xs text-destructive">{errors.map((error, index) => <li key={index}>{error}</li>)}</ul>}
          {files.length > 0 && <ul aria-label="Attachments" className="max-h-28 divide-y overflow-auto rounded-md border px-2">
            {files.map((file, index) => (
              <li key={index} className="flex min-w-0 items-center gap-2 py-1 pl-1 text-sm">
                <span title={file.name} className="flex-1 truncate">{file.name}</span>
                <Button type="button" variant="ghost" size="icon" className="h-7 w-7 shrink-0"
                  aria-label={`Remove ${file.name}`} disabled={isLoading}
                  onClick={() => setAttachments({ files: files.filter((_, position) => position !== index), errors: [] })}>
                  <X size={15} aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ul>}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t bg-muted/30 px-5 py-3 sm:px-6">
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground" role="status">
          {isLoading ? <><Loader2 size={14} className="animate-spin" aria-hidden="true" /> Preparing your update…</>
            : <><Sparkles size={14} className="text-primary" aria-hidden="true" /> AI-assisted formatting</>}
        </p>
        <div className="ml-auto flex items-center gap-2">
          <Button type="button" variant="ghost" size="sm" disabled={isLoading} onClick={onCancel}>Cancel</Button>
          <Button type="submit" size="sm" disabled={!canSubmit}><Send size={15} className="mr-1.5" aria-hidden="true" /> Create Update</Button>
        </div>
      </div>
    </form>
  );
}
