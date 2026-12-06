import { useMutation } from "@tanstack/react-query";
import { queryClient, getApiUrl } from "@/lib/queryClient";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Megaphone, Sparkles } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { UnifiedUpload } from "./unified-upload";

interface CreateUpdateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  preloadedFiles?: File[];
}

export default function CreateUpdateModal({
  isOpen,
  onClose,
  onSuccess,
  preloadedFiles = [],
}: CreateUpdateModalProps) {
  const { toast } = useToast();

  // Create update mutation using the new unified endpoint
  const createMutation = useMutation({
    mutationFn: async (data: { contextText: string; files: File[] }) => {
      const formData = new FormData();
      formData.append("contextText", data.contextText); // Unified endpoint expects "contextText"

      data.files.forEach((file) => {
        formData.append("files", file);
      });

      const response = await fetch(getApiUrl("/api/updates/unified"), {
        method: "POST",
        body: formData,
        credentials: "include",
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || "Failed to create update");
      }

      return response.json();
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["/api/updates"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats/dashboard"] });
      onSuccess();

      toast({
        title: "Update created successfully",
        description: `Categorized as: ${
          result.processing?.category?.category || "Unknown"
        }`,
      });
    },
    onError: (error: any) => {
      console.error("Create update error:", error);

      let errorMessage = "An unexpected error occurred";

      if (error.message) {
        errorMessage = error.message;
      }

      // Handle specific error cases
      if (error.message?.includes("File too large")) {
        errorMessage =
          "One or more files are too large. Maximum file size is 50MB per file.";
      } else if (error.message?.includes("Too many files")) {
        errorMessage = "Too many files selected. Maximum 10 files allowed.";
      } else if (error.message?.includes("File type")) {
        errorMessage =
          "Unsupported file type. Please use PDF, DOCX, PPT, images, or text files.";
      } else if (error.message?.includes("AI processing failed")) {
        errorMessage =
          "AI processing failed. Please try again or contact support.";
      }

      toast({
        title: "Failed to create update",
        description: errorMessage,
        variant: "destructive",
      });
    },
  });

  const handleClose = () => {
    if (!createMutation.isPending) onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="block max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-lg overflow-y-auto rounded-xl bg-card p-0"
        data-testid="create-update-modal">
        <DialogHeader className="flex flex-row items-start gap-3 space-y-0 border-b bg-primary/5 px-5 py-4 pr-10 text-left sm:px-6 sm:pr-10">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground">
            <Megaphone size={20} aria-hidden="true" />
          </span>
          <div>
            <DialogTitle data-testid="modal-title" className="text-xl leading-tight">Create New Update</DialogTitle>
            <DialogDescription className="mt-1">Write a message or attach a file for your class.</DialogDescription>
          </div>
        </DialogHeader>
        <UnifiedUpload onSubmit={createMutation.mutateAsync} onCancel={handleClose}
          preloadedFiles={preloadedFiles} isLoading={createMutation.isPending} />
        <Dialog open={createMutation.isPending}>
          <DialogContent
            className="w-[calc(100%-2rem)] max-w-sm gap-5 rounded-2xl bg-card px-6 py-7 text-center [&>button]:hidden motion-reduce:animate-none"
            onEscapeKeyDown={(event) => event.preventDefault()}
            onPointerDownOutside={(event) => event.preventDefault()}
          >
            <div className="relative mx-auto grid h-24 w-24 place-items-center text-primary" aria-hidden="true">
              <span className="absolute inset-1 rounded-full border border-primary/20 motion-safe:animate-ping [animation-duration:2.4s]" />
              <span className="absolute inset-2 rounded-full border-2 border-primary/15 border-t-primary motion-safe:animate-spin [animation-duration:1.6s]" />
              <span className="absolute inset-4 rounded-full border border-primary/20 border-b-primary motion-safe:animate-spin [animation-direction:reverse] [animation-duration:2.2s]" />
              <span className="grid h-12 w-12 place-items-center rounded-xl bg-primary/10 motion-safe:animate-pulse"><Sparkles size={24} /></span>
            </div>
            <DialogHeader className="text-center sm:text-center">
              <DialogTitle className="text-xl">Preparing your update</DialogTitle>
              <DialogDescription>Formatting your content and saving it to class updates.</DialogDescription>
            </DialogHeader>
            <div className="flex justify-center gap-1.5" aria-hidden="true">
              {[0, 140, 280].map((delay) => <span key={delay} className="h-2 w-2 rounded-full bg-primary motion-safe:animate-bounce" style={{ animationDelay: `${delay}ms` }} />)}
            </div>
          </DialogContent>
        </Dialog>
      </DialogContent>
    </Dialog>
  );
}
