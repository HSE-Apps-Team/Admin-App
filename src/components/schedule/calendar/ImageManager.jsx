/* eslint-disable @next/next/no-img-element -- images are base64 data URLs from MongoDB */
import React, { useEffect, useRef, useState } from "react";

import SectionHeader from "@/src/components/ui/SectionHeader";
import { useToast } from "@/src/components/ui/Toast";
import { useConfirm } from "@/src/components/ui/Confirm";
import { EmptyState, ErrorState, LoadingState } from "@/src/components/ui/States";

// Calendar images: upload, list, delete. (No rename or replace.)
// Requests (unchanged):
//   GET    /api/schedule/calendar
//   POST   /api/schedule/calendar  { image, name }   image = compressed JPEG data URL
//   DELETE /api/schedule/calendar  { id }

// Vercel's serverless functions enforce a hard ~4.5mb request body limit that
// no Next.js config can raise, so large photos must be downscaled/recompressed
// client-side before they're ever turned into a base64 data URL.
const MAX_DIMENSION = 1600;
const JPEG_QUALITY = 0.8;

const compressImage = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read the selected file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Could not decode the selected image."));
      img.onload = () => {
        const scale = Math.min(1, MAX_DIMENSION / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);

        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        resolve(canvas.toDataURL("image/jpeg", JPEG_QUALITY));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });

export default function ImageManager() {
  const toast = useToast();
  const confirm = useConfirm();
  const fileInput = useRef(null);
  const [images, setImages] = useState([]);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState("");
  const [image, setImage] = useState(null);
  const [fileName, setFileName] = useState("");
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState("");

  const fetchImages = async () => {
    setListLoading(true);
    setListError("");
    try {
      const response = await fetch("/api/schedule/calendar", { method: "GET" });
      if (response.ok) {
        const data = await response.json();
        setImages(data);
      } else {
        setListError("Couldn't load images.");
      }
    } catch (error) {
      console.error("Error fetching images:", error);
      setListError("Couldn't load images.");
    } finally {
      setListLoading(false);
    }
  };

  useEffect(() => {
    fetchImages();
  }, []);

  const handleImageChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    try {
      const compressedDataUrl = await compressImage(file);
      setImage(compressedDataUrl);
      setFileName(file.name);
    } catch (error) {
      console.error("Error processing image:", error);
      toast.error("Could not process the selected image. Please try a different file.");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!image) {
      toast.error("Please select an image before submitting.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/schedule/calendar", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ image, name }),
      });

      if (response.ok) {
        const newImage = await response.json();
        // Same as before: the API answers { message, insertedId }, and that object is what gets appended.
        setImages((prevImages) => [...prevImages, newImage]);
        toast.success("Image uploaded successfully!");
        setImage(null);
        setFileName("");
        setName("");
        if (fileInput.current) fileInput.current.value = "";
      } else if (response.status === 413) {
        toast.error("Failed to upload image: the file is too large. Please use a smaller image.");
      } else {
        let message = `Request failed with status ${response.status}`;
        try {
          const errorData = await response.json();
          message = errorData.message || message;
        } catch {
          // Response wasn't JSON (e.g. a plain error page); fall back to status text above.
        }
        toast.error("Failed to upload image: " + message);
      }
    } catch (error) {
      console.error("Error uploading image:", error);
      toast.error("An error occurred while uploading: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (img) => {
    const ok = await confirm({
      title: "Delete this image?",
      message: (
        <>
          <b>{img.name || "This image"}</b> will be removed from the Schedule App.
        </>
      ),
      confirmLabel: "Delete image",
      danger: true,
    });
    if (!ok) return;
    const id = img._id;
    try {
      const response = await fetch(`/api/schedule/calendar`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });

      if (response.ok) {
        setImages((prevImages) => prevImages.filter((i) => i._id !== id));
        toast.success("Image deleted successfully!");
      } else {
        const errorData = await response.json().catch(() => ({}));
        toast.error("Failed to delete image: " + (errorData.message || `status ${response.status}`));
      }
    } catch (error) {
      console.error("Error deleting image:", error);
      toast.error("An error occurred. Please try again.");
    }
  };

  return (
    <section className="card gap-4 p-6">
      <SectionHeader icon="bi-images" size="md" title="Image Manager">
        <input
          className="fld w-[260px] max-w-full"
          placeholder="Image name"
          aria-label="Image name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <input ref={fileInput} type="file" accept="image/*" onChange={handleImageChange} className="sr-only" id="calendar-image-file" />
        <label
          htmlFor="calendar-image-file"
          className="btn cursor-pointer border border-field bg-white px-3.5 py-2.5 text-royal hover:bg-soft"
        >
          <i className="bi bi-paperclip" aria-hidden="true" /> {fileName ? "Change file" : "Choose file"}
        </label>
        <button type="button" onClick={handleSubmit} disabled={loading} className="btn-primary px-[18px] py-2.5">
          <i className="bi bi-upload" aria-hidden="true" /> {loading ? "Uploading…" : "Upload"}
        </button>
      </SectionHeader>

      {image && (
        <div className="flex items-center gap-3 rounded-xl bg-soft p-2.5">
          <img src={image} alt="Selected image preview" className="h-14 w-14 rounded-lg object-cover" />
          <span className="min-w-0 flex-1 truncate text-[.85rem]">
            <b>Ready to upload:</b> {fileName} <span className="text-muted">(compressed in your browser)</span>
          </span>
        </div>
      )}

      {listLoading ? (
        <LoadingState label="Loading images…" />
      ) : listError ? (
        <ErrorState message={listError} onRetry={fetchImages} />
      ) : images.length === 0 ? (
        <EmptyState icon="bi-image" title="No images yet" message="Upload one with the controls above." />
      ) : (
        <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(220px,1fr))]">
          {images.map((img, i) => (
            <div key={img._id || `new-${i}`} className="flex flex-col overflow-hidden rounded-[14px] border border-line">
              {img.imgUrl ? (
                <img src={img.imgUrl} alt={img.name || "Calendar image"} className="h-[120px] w-full bg-divider object-cover" />
              ) : (
                <span className="flex h-[120px] items-center justify-center bg-divider text-[1.6rem] text-faint">
                  <i className="bi bi-image" aria-hidden="true" />
                </span>
              )}
              <div className="flex items-center gap-2 px-3 py-2.5">
                <span className="min-w-0 flex-grow truncate text-[.86rem] font-semibold">{img.name || "Untitled image"}</span>
                <button
                  type="button"
                  aria-label={`Delete image ${img.name || ""}`}
                  className="icon-btn p-1.5 text-red-dark"
                  onClick={() => handleDelete(img)}
                >
                  <i className="bi bi-trash3" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
