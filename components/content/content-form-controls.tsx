"use client";

import { ChangeEvent, DragEvent, useEffect, useRef, useState, useSyncExternalStore } from "react";
import LinkExtension from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import TextAlign from "@tiptap/extension-text-align";
import Underline from "@tiptap/extension-underline";
import { type Editor, EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Heading1,
  Heading2,
  ImagePlus,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  type LucideIcon,
  Pencil,
  Trash2,
  UnderlineIcon,
  UploadCloud,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatBytes, validateImageFile } from "@/lib/upload-limits";

export function FieldError({ message }: Readonly<{ message?: string }>) {
  if (!message) {
    return null;
  }

  return <p className="text-sm text-destructive">{message}</p>;
}

type ToolbarAction = {
  label: string;
  Icon: LucideIcon;
  isActive: (editor: Editor) => boolean;
  run: (editor: Editor) => void;
};

function setLink(editor: Editor) {
  const previousUrl = editor.getAttributes("link").href as string | undefined;
  const url = window.prompt("URL del enlace", previousUrl ?? "");

  if (url === null) {
    return;
  }

  const link = editor.chain().focus().extendMarkRange("link");
  if (url.trim()) {
    link.setLink({ href: url }).run();
  } else {
    link.unsetLink().run();
  }
}

const TOOLBAR: ToolbarAction[] = [
  { label: "Negrita", Icon: Bold, isActive: (e) => e.isActive("bold"), run: (e) => e.chain().focus().toggleBold().run() },
  { label: "Cursiva", Icon: Italic, isActive: (e) => e.isActive("italic"), run: (e) => e.chain().focus().toggleItalic().run() },
  { label: "Subrayado", Icon: UnderlineIcon, isActive: (e) => e.isActive("underline"), run: (e) => e.chain().focus().toggleUnderline().run() },
  { label: "Título", Icon: Heading1, isActive: (e) => e.isActive("heading", { level: 1 }), run: (e) => e.chain().focus().toggleHeading({ level: 1 }).run() },
  { label: "Subtítulo", Icon: Heading2, isActive: (e) => e.isActive("heading", { level: 2 }), run: (e) => e.chain().focus().toggleHeading({ level: 2 }).run() },
  { label: "Lista", Icon: List, isActive: (e) => e.isActive("bulletList"), run: (e) => e.chain().focus().toggleBulletList().run() },
  { label: "Lista numerada", Icon: ListOrdered, isActive: (e) => e.isActive("orderedList"), run: (e) => e.chain().focus().toggleOrderedList().run() },
  { label: "Alinear a la izquierda", Icon: AlignLeft, isActive: (e) => e.isActive({ textAlign: "left" }), run: (e) => e.chain().focus().setTextAlign("left").run() },
  { label: "Centrar", Icon: AlignCenter, isActive: (e) => e.isActive({ textAlign: "center" }), run: (e) => e.chain().focus().setTextAlign("center").run() },
  { label: "Alinear a la derecha", Icon: AlignRight, isActive: (e) => e.isActive({ textAlign: "right" }), run: (e) => e.chain().focus().setTextAlign("right").run() },
  { label: "Enlace", Icon: LinkIcon, isActive: (e) => e.isActive("link"), run: setLink },
];

function ToolbarButton({ action, editor }: Readonly<{ action: ToolbarAction; editor: Editor | null }>) {
  const active = editor ? action.isActive(editor) : false;

  return (
    <Button
      aria-label={action.label}
      aria-pressed={active}
      className={cn("h-8 w-8", active && "bg-primary text-primary-foreground hover:bg-primary/90")}
      disabled={!editor}
      onClick={() => editor && action.run(editor)}
      size="icon"
      type="button"
      variant={active ? "default" : "ghost"}
    >
      <action.Icon className="h-4 w-4" />
    </Button>
  );
}

function useHydrated() {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}

export function RichTextEditor({
  error,
  label = "Descripción",
  onChange,
  placeholder = "Describe el contenido...",
  value,
}: Readonly<{
  error?: string;
  /** Nombre del campo para lectores de pantalla. */
  label?: string;
  onChange: (value: string) => void;
  placeholder?: string;
  value?: string;
}>) {
  const mounted = useHydrated();

  if (!mounted) {
    return <RichTextEditorFallback error={error} placeholder={placeholder} />;
  }

  return <RichTextEditorInner error={error} label={label} onChange={onChange} placeholder={placeholder} value={value} />;
}

function RichTextEditorFallback({ error, placeholder }: Readonly<{ error?: string; placeholder: string }>) {
  return (
    <div className="space-y-2">
      <div className="overflow-hidden rounded-xl border bg-card">
        <div className="flex flex-wrap gap-1 border-b bg-muted/40 p-2">
          {TOOLBAR.map(({ label }) => (
            <div className="h-8 w-8 rounded-lg bg-muted" key={label} />
          ))}
        </div>
        <div className="min-h-40 rounded-b-xl bg-background px-3 py-3 text-sm text-muted-foreground">{placeholder}</div>
      </div>
      <FieldError message={error} />
    </div>
  );
}

function RichTextEditorInner({
  error,
  label,
  onChange,
  placeholder,
  value,
}: Readonly<{
  error?: string;
  label: string;
  onChange: (value: string) => void;
  placeholder: string;
  value?: string;
}>) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2] },
        link: false,
        underline: false,
      }),
      Underline,
      LinkExtension.configure({
        autolink: true,
        openOnClick: false,
      }),
      TextAlign.configure({
        types: ["heading", "paragraph"],
      }),
      Placeholder.configure({
        placeholder,
      }),
    ],
    content: value ?? "",
    editorProps: {
      attributes: {
        "aria-label": label,
        class:
          "min-h-40 rounded-b-xl bg-background px-3 py-3 text-sm leading-6 outline-none [&_a]:text-primary [&_a]:underline [&_h1]:text-2xl [&_h1]:font-semibold [&_h2]:text-xl [&_h2]:font-semibold [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5",
      },
    },
    immediatelyRender: false,
    shouldRerenderOnTransaction: true,
    onUpdate({ editor: tiptapEditor }) {
      onChange(tiptapEditor.getHTML());
    },
  });

  return (
    <div className="space-y-2">
      <div className="overflow-hidden rounded-xl border bg-card">
        <div className="flex flex-wrap gap-1 border-b bg-muted/40 p-2">
          {TOOLBAR.map((action) => (
            <ToolbarButton action={action} editor={editor} key={action.label} />
          ))}
        </div>
        <EditorContent editor={editor} />
      </div>
      <FieldError message={error} />
    </div>
  );
}

function FileSize({ file, maxBytes, maxBytesLabel }: Readonly<{ file: File; maxBytes?: number; maxBytesLabel?: string }>) {
  if (!maxBytes) {
    return formatBytes(file.size);
  }

  const text = `${formatBytes(file.size)} · límite ${maxBytesLabel ?? formatBytes(maxBytes)}`;
  return file.size > maxBytes * 0.85 ? <span className="text-amber-600 dark:text-amber-400">{text}</span> : text;
}

export function ContentImageUpload({
  emptyLabel = "Sin imagen seleccionada",
  error,
  file,
  onChange,
  onPreviewUrlChange,
  /** Imagen remota ya guardada (p. ej. avatar actual) cuando aún no hay archivo nuevo seleccionado. */
  remotePreviewUrl,
  accept = "image/jpeg,image/png,image/webp",
  formatDescription = "JPG, PNG o WEBP · Máx. 5MB",
  previewObjectFit = "cover",
  maxBytes,
  maxBytesLabel,
  onValidationError,
}: Readonly<{
  emptyLabel?: string;
  error?: string;
  file?: File;
  onChange: (file: File | undefined) => void;
  onPreviewUrlChange: (url: string | null) => void;
  remotePreviewUrl?: string | null;
  accept?: string;
  formatDescription?: string;
  previewObjectFit?: "cover" | "contain";
  maxBytes?: number;
  maxBytesLabel?: string;
  onValidationError?: (message: string | undefined) => void;
}>) {
  const inputRef = useRef<HTMLInputElement>(null);
  const objectUrlRef = useRef<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [rejection, setRejection] = useState<string>();

  /** Sin `onValidationError`, el motivo se muestra aquí y el campo queda inválido: el navegador no envía el formulario. */
  function reportValidation(message: string | undefined) {
    if (onValidationError) {
      onValidationError(message);
    } else {
      setRejection(message);
      inputRef.current?.setCustomValidity(message ?? "");
    }
  }

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
    };
  }, []);

  function selectFile(nextFile?: File) {
    if (!nextFile) {
      return;
    }

    const validationMessage = validateImageFile(nextFile, { maxBytes, maxBytesLabel, accept });
    if (validationMessage) {
      reportValidation(validationMessage);
      if (inputRef.current) {
        inputRef.current.value = "";
      }
      return;
    }

    reportValidation(undefined);

    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
    }

    const nextPreview = URL.createObjectURL(nextFile);
    objectUrlRef.current = nextPreview;
    setPreviewUrl(nextPreview);
    onPreviewUrlChange(nextPreview);
    onChange(nextFile);
  }

  function removeFile() {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }

    setPreviewUrl(null);
    onPreviewUrlChange(remotePreviewUrl ?? null);
    onChange(undefined);
    reportValidation(undefined);
    if (inputRef.current) {
      inputRef.current.value = "";
    }
  }

  function onDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setIsDragging(false);
    selectFile(event.dataTransfer.files?.[0]);
  }

  function onFileChange(event: ChangeEvent<HTMLInputElement>) {
    selectFile(event.target.files?.[0]);
  }

  const displayPreview = previewUrl ?? remotePreviewUrl ?? null;
  const hasLocalSelection = Boolean(previewUrl);

  return (
    <div className="space-y-3">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <label
          className={cn(
            "relative flex min-h-44 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed bg-background p-6 text-center transition-colors focus-within:ring-2 focus-within:ring-ring",
            isDragging && "border-primary bg-primary/10",
          )}
          onDragLeave={() => setIsDragging(false)}
          onDragOver={(event) => {
            event.preventDefault();
            setIsDragging(true);
          }}
          onDrop={onDrop}
        >
          <input accept={accept} className="sr-only" onChange={onFileChange} ref={inputRef} type="file" />
          <span className="grid h-12 w-12 place-items-center rounded-full bg-primary/10 text-primary">
            <UploadCloud className="h-6 w-6" />
          </span>
          <span className="mt-3 font-medium">Arrastra una imagen o haz clic para seleccionar</span>
          <span className="text-sm text-muted-foreground">{formatDescription}</span>
        </label>

        <div className="overflow-hidden rounded-xl border bg-card">
          {displayPreview ? (
            <>
              <div className="relative h-36 bg-muted">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  alt="Vista previa del archivo"
                  className={cn("h-full w-full", previewObjectFit === "contain" ? "object-contain p-2" : "object-cover")}
                  src={displayPreview}
                />
                {hasLocalSelection ? (
                  <Button className="absolute right-2 top-2" onClick={removeFile} size="icon" type="button" variant="secondary">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                ) : null}
              </div>
              <div className="flex items-center justify-between gap-3 p-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">
                    {file?.name ?? (remotePreviewUrl ? "Imagen actual" : "")}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {file ? <FileSize file={file} maxBytes={maxBytes} maxBytesLabel={maxBytesLabel} /> : null}
                  </p>
                </div>
                <Button onClick={() => inputRef.current?.click()} size="sm" type="button" variant="outline">
                  <Pencil className="h-4 w-4" />
                  Cambiar
                </Button>
              </div>
            </>
          ) : (
            <div className="grid h-full min-h-44 place-items-center p-4 text-center text-muted-foreground">
              <div>
                <ImagePlus className="mx-auto h-8 w-8" />
                <p className="mt-2 text-sm">{emptyLabel}</p>
              </div>
            </div>
          )}
        </div>
      </div>
      <FieldError message={rejection ?? error} />
      {rejection ? (
        <Button onClick={() => reportValidation(undefined)} size="sm" type="button" variant="outline">
          Descartar archivo
        </Button>
      ) : null}
    </div>
  );
}
