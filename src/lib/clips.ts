import { supabase } from "./supabase";
import type { ChallengeEvent, Clip } from "./types";

export const MAX_SECONDS = 30;
const MAX_BYTES = 50 * 1024 * 1024; // Supabase free plan limit per file
const KEEP_MS = 7 * 24 * 3600 * 1000;
const bucket = () => supabase.storage.from("clips");

export const clipsDeletedAt = (event: ChallengeEvent) => Date.parse(event.ends_at) + KEEP_MS;

// Returns why a video picked from the phone can't be used, or null if it's fine.
export async function checkVideo(file: File): Promise<string | null> {
  if (file.size > MAX_BYTES) return "That video is over 50 MB. Film it here instead, it stays small.";
  const url = URL.createObjectURL(file);
  try {
    const seconds = await new Promise<number>((resolve, reject) => {
      const video = document.createElement("video");
      video.preload = "metadata";
      video.onloadedmetadata = () => resolve(video.duration);
      video.onerror = () => reject(new Error());
      video.src = url;
    });
    // Half a second of slack: a "30 second" phone clip often reads 30.2.
    return seconds > MAX_SECONDS + 0.5 ? `Keep it under ${MAX_SECONDS} seconds. Trim it in your gallery first.` : null;
  } catch {
    return "Your phone can't open that video.";
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function uploadVideo(file: File, eventId: number, userId: string, kind: "training" | "final") {
  const extension = file.type.includes("webm") ? "webm" : file.type.includes("quicktime") ? "mov" : "mp4";
  const path = `${eventId}/${kind}/${userId}/${crypto.randomUUID()}.${extension}`;
  const { error } = await bucket().upload(path, file, { contentType: file.type.split(";")[0] || "video/mp4" });
  if (error) throw error;
  return path;
}

export async function removeVideo(path: string) {
  const { error } = await bucket().remove([path]);
  if (error) throw error;
}

export async function videoUrl(path: string) {
  const { data, error } = await bucket().createSignedUrl(path, 3600);
  if (error) throw error;
  return data.signedUrl;
}

export async function downloadVideo(path: string, name: string) {
  const { data, error } = await bucket().download(path);
  if (error) throw error;
  return new File([data], `${name}.${path.split(".").pop()}`, { type: data.type });
}

// shortcut: old training clips go when a member next opens the event, use a scheduled job if storage fills up
export async function removeExpiredClips(event: ChallengeEvent, clips: Clip[]) {
  if (!clips.length || Date.now() < clipsDeletedAt(event)) return clips;
  const { error } = await bucket().remove(clips.map((c) => c.path));
  if (error) return clips;
  await supabase.from("clips").delete().eq("event_id", event.id);
  return [];
}
