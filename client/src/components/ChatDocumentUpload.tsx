import { useState, useRef } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Paperclip, FileText, Image, Trash2, Loader2, AlertCircle, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
const ALLOWED_EXTENSIONS = [".pdf", ".txt", ".md", ".jpg", ".jpeg", ".png", ".webp"];
const IMAGE_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp"];

export default function ChatDocumentUpload() {
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const documents = useQuery(api.documents.getUserDocuments);
  const generateUploadUrl = useMutation(api.documents.generateUploadUrl);
  const createDocument = useMutation(api.documents.createDocument);
  const deleteDocument = useMutation(api.documents.deleteDocument);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const ext = "." + file.name.split(".").pop()?.toLowerCase();
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      toast.error("Supported formats: PDF, TXT, Markdown, JPEG, PNG, WebP");
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      toast.error("File size must be under 10MB");
      return;
    }

    setIsUploading(true);
    try {
      const uploadUrl = await generateUploadUrl({
        fileBytes: file.size,
        fileType: file.type || "application/octet-stream",
        uploadSource: "knowledge_rack",
      });

      const uploadResponse = await fetch(uploadUrl, {
        method: "POST",
        headers: { "Content-Type": file.type || "application/octet-stream" },
        body: file,
      });

      if (!uploadResponse.ok) throw new Error("Upload failed");

      const { storageId } = await uploadResponse.json();

      await createDocument({
        storageId,
        fileName: file.name,
        fileType: file.type || "application/octet-stream",
        fileSizeBytes: file.size,
      });

      toast.success("Document uploaded — processing started");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleDelete = async (docId: string) => {
    try {
      await deleteDocument({ documentId: docId as never });
      toast.success("Document deleted");
    } catch {
      toast.error("Failed to delete document");
    }
  };

  const statusIcon = (status: string) => {
    switch (status) {
      case "processing":
        return <Loader2 className="h-3 w-3 animate-spin text-[color:var(--gold-deep)]" />;
      case "ready":
        return <CheckCircle2 className="h-3 w-3 text-[color:var(--green)]" />;
      case "error":
        return <AlertCircle className="h-3 w-3 text-destructive" />;
      default:
        return <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />;
    }
  };

  const docCount = documents?.length ?? 0;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative size-11"
          disabled={isUploading}
          title="Upload documents for the AI Buddy"
        >
          {isUploading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Paperclip className="h-4 w-4" />
          )}
          {docCount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-sm text-primary-foreground">
              {docCount}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-3" side="top" align="end">
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="font-semibold text-sm">Your Documents</h4>
            <Badge variant="outline" className="text-sm">{docCount}/5</Badge>
          </div>

          {documents && documents.length > 0 ? (
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {(documents as Array<{ _id: string; fileName: string; status: string; [k: string]: unknown }>).map((doc: { _id: string; fileName: string; status: string; [k: string]: unknown }) => (
                <div
                  key={doc._id}
                  className="flex items-center justify-between gap-2 p-2 rounded-md bg-muted/50 text-sm"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {statusIcon(doc.status)}
                    {IMAGE_EXTENSIONS.some((ext) => doc.fileName.toLowerCase().endsWith(ext))
                      ? <Image className="h-3 w-3 shrink-0 text-muted-foreground" />
                      : <FileText className="h-3 w-3 shrink-0 text-muted-foreground" />
                    }
                    <span className="truncate">{doc.fileName}</span>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-11 shrink-0"
                    onClick={() => handleDelete(doc._id)}
                  >
                    <Trash2 className="h-3 w-3 text-destructive" />
                  </Button>
                </div>
              ))}
            </div>
          ) : (
            <p className="py-2 text-center text-sm text-muted-foreground">
              Upload documents or photos so the AI Buddy can reference them
            </p>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.txt,.md,.jpg,.jpeg,.png,.webp"
            className="hidden"
            onChange={handleFileSelect}
          />
          <Button
            variant="outline"
            size="sm"
            className="min-h-11 w-full gap-2"
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading || docCount >= 5}
          >
            <Paperclip className="h-3 w-3" />
            {docCount >= 5 ? "Document limit reached" : "Upload Document"}
          </Button>
          <p className="text-center text-sm leading-tight text-muted-foreground">
            PDF, TXT, Markdown, JPEG, PNG, WebP — max 10 MB
          </p>
        </div>
      </PopoverContent>
    </Popover>
  );
}
