"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { EmptyState, Panel } from "@/components/ui";

type LearningItemStatus = "not-started" | "in-progress" | "completed" | "awaiting-grading";
type LearningItem = {
  id: string;
  title: string;
  type: "video" | "pdf" | "note" | "quiz" | "assignment" | "project";
  required: boolean;
  status: LearningItemStatus;
  topicId: string;
  chapterId: string;
  url?: string;
  content?: string;
  quizId?: string;
  homeworkId?: string;
  videoPercent?: number;
  videoRequiredPercent?: number;
  videoDurationSeconds?: number;
};
type CourseProgress = {
  enrollmentId: string;
  courseId: string;
  courseTitle: string;
  progress: { completed: number; total: number; percent: number };
  completedChapters: number;
  totalChapters: number;
  remainingRequiredItems: number;
  nextRequiredItem: LearningItem | null;
  chapters: {
    id: string;
    title: string;
    progress: { completed: number; total: number; percent: number };
    topics: { id: string; title: string; progress: { completed: number; total: number; percent: number }; items: LearningItem[] }[];
  }[];
  credential: { type: string; eligible: boolean; minimumProgressPercent: number; remaining: string[] };
  lastItemId: string | null;
  videos: { itemId: string; positionSeconds: number; durationSeconds: number; watchedSeconds: number }[];
};

const stateLabels: Record<LearningItemStatus, string> = {
  "not-started": "Not started",
  "in-progress": "In progress",
  completed: "Completed",
  "awaiting-grading": "Awaiting grading",
};

export function CourseProgressPanel({
  enrollmentId,
  onStartQuiz,
  onProgress,
}: {
  enrollmentId: string;
  onStartQuiz: (quizId: string) => void;
  onProgress?: (progress: CourseProgress) => void;
}) {
  const [data, setData] = useState<CourseProgress | null>(null);
  const [activeItemId, setActiveItemId] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const lastVideoSavePosition = useRef(new Map<string, number>());

  useEffect(() => {
    const controller = new AbortController();
    void fetch(`/api/elearning?kind=progress&enrollmentId=${encodeURIComponent(enrollmentId)}`, { signal: controller.signal })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Course progress could not be loaded.");
        if (controller.signal.aborted) return;
        setData(result.progress);
        onProgress?.(result.progress);
        setActiveItemId(result.progress.lastItemId || result.progress.nextRequiredItem?.id || "");
      })
      .catch((cause) => {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Course progress could not be loaded.");
      });
    return () => controller.abort();
  }, [enrollmentId, onProgress]);

  const send = useCallback(async (body: Record<string, unknown>) => {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/elearning?kind=progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enrollmentId, ...body }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Course progress could not be saved.");
      setData(result.progress);
      onProgress?.(result.progress);
      return result.progress as CourseProgress;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Course progress could not be saved.");
      return null;
    } finally {
      setBusy(false);
    }
  }, [enrollmentId, onProgress]);

  async function openItem(item: LearningItem) {
    setActiveItemId(item.id);
    await send({ action: "open", topicId: item.topicId, itemId: item.id });
  }

  async function saveVideoPosition(item: LearningItem, positionSeconds: number) {
    if (!item.videoDurationSeconds) return;
    await send({
      action: "video-progress",
      topicId: item.topicId,
      itemId: item.id,
      positionSeconds,
      durationSeconds: item.videoDurationSeconds,
    });
  }

  function onVideoTimeUpdate(item: LearningItem) {
    const player = videoRef.current;
    if (!player) return;
    const position = player.currentTime;
    const last = lastVideoSavePosition.current.get(item.id);
    if (last !== undefined && position >= last && position - last < 8) return;
    lastVideoSavePosition.current.set(item.id, position);
    void saveVideoPosition(item, player.currentTime);
  }

  if (error && !data) return <div role="alert" className="alert err">{error}</div>;
  if (!data) return <p role="status" className="mk-muted">Loading saved course progress…</p>;

  return (
    <Panel title={`My Course · ${data.courseTitle}`} meta={`${data.progress.completed}/${data.progress.total} REQUIRED ITEMS`}>
      {error ? <div role="alert" className="alert err">{error}</div> : null}
      {!data.chapters.some((chapter) => chapter.topics.some((topic) => topic.items.length)) ? (
        <EmptyState message="This course still uses its lecture schedule. Open Live & Recorded to continue." />
      ) : (
        <>
          <div className="form-grid" style={{ alignItems: "center", marginBottom: 16 }}>
            <div>
              <strong>{data.progress.percent}% complete</strong>
              <div className="sub">{data.completedChapters}/{data.totalChapters} chapters · {data.remainingRequiredItems} required items remaining</div>
              <div className="progress" style={{ marginTop: 7 }}><i style={{ width: `${data.progress.percent}%` }} /></div>
            </div>
            <div>
              {data.nextRequiredItem ? (
                <button type="button" className="btn-dark" disabled={busy} onClick={() => void openItem(data.nextRequiredItem!)}>
                  Continue learning · {data.nextRequiredItem.title}
                </button>
              ) : <strong>All required course items are complete.</strong>}
            </div>
          </div>

          {data.credential.type !== "none" ? (
            <div className="alert" role="status">
              {data.credential.eligible
                ? `${data.credential.type} eligibility requirements are complete.`
                : `Credential requirements remaining: ${data.credential.remaining.join(" ")}`}
            </div>
          ) : null}

          {data.chapters.map((chapter, chapterIndex) => (
            <section key={chapter.id} style={{ border: "1px solid var(--line)", borderRadius: 10, padding: 14, marginTop: 12 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center" }}>
                <strong>Chapter {chapterIndex + 1}: {chapter.title}</strong>
                <span>{chapter.progress.completed}/{chapter.progress.total} required · {chapter.progress.percent}%</span>
              </div>
              <div className="progress" style={{ margin: "8px 0 12px" }}><i style={{ width: `${chapter.progress.percent}%` }} /></div>
              {chapter.topics.map((topic) => (
                <div key={topic.id} style={{ marginTop: 10 }}>
                  <strong>{topic.title}</strong>
                  <div className="sub">{topic.progress.completed}/{topic.progress.total} required items</div>
                  <div style={{ display: "grid", gap: 8, marginTop: 8 }}>
                    {topic.items.map((item) => (
                      <div key={item.id} style={{ padding: 10, border: "1px solid var(--line)", borderRadius: 8 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                          <div>
                            <strong>{item.title}</strong>
                            <div className="sub">{item.type} · {item.required ? "Required" : "Optional"} · {stateLabels[item.status]}</div>
                          </div>
                          <div className="row-actions">
                            <button type="button" className="link-btn" disabled={busy} onClick={() => void openItem(item)}>
                              {activeItemId === item.id ? "Selected" : item.status === "completed" ? "Review" : "Open"}
                            </button>
                            {item.type === "pdf" && item.url ? (
                              <a className="link-btn" href={item.url} target="_blank" rel="noreferrer" onClick={() => void openItem(item)}>Open PDF</a>
                            ) : null}
                            {(item.type === "pdf" || item.type === "note") && item.status !== "completed" ? (
                              <button type="button" className="link-btn" disabled={busy} onClick={() => void send({ action: "complete-reading", itemId: item.id })}>
                                Mark read
                              </button>
                            ) : null}
                            {item.type === "quiz" && item.quizId ? (
                              <button type="button" className="link-btn" onClick={() => onStartQuiz(item.quizId!)}>Open quiz</button>
                            ) : null}
                            {(item.type === "assignment" || item.type === "project") ? (
                              <a className="link-btn" href={`/homework?courseId=${encodeURIComponent(data.courseId)}`}>Open assignment</a>
                            ) : null}
                          </div>
                        </div>
                        {item.type === "video" && item.url && activeItemId === item.id ? (
                          <video
                            ref={videoRef}
                            key={item.id}
                            src={item.url}
                            controls
                            preload="metadata"
                            onLoadedMetadata={(event) => {
                              const saved = data.videos.find((video) => video.itemId === item.id);
                              if (saved?.positionSeconds && event.currentTarget.duration > saved.positionSeconds) {
                                event.currentTarget.currentTime = saved.positionSeconds;
                              }
                            }}
                            onTimeUpdate={() => onVideoTimeUpdate(item)}
                            onPause={() => {
                              if (videoRef.current) void saveVideoPosition(item, videoRef.current.currentTime);
                            }}
                            style={{ width: "100%", maxHeight: 420, marginTop: 10, background: "#111", borderRadius: 8 }}
                          />
                        ) : null}
                        {item.type === "video" ? (
                          <div className="sub" style={{ marginTop: 6 }}>
                            Watched {Math.min(100, item.videoPercent || 0)}% · {item.videoRequiredPercent || 90}% required
                          </div>
                        ) : null}
                        {item.type === "note" && activeItemId === item.id ? (
                          <div style={{ whiteSpace: "pre-wrap", marginTop: 10 }}>{item.content || "No notes have been added to this topic yet."}</div>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </section>
          ))}
        </>
      )}
    </Panel>
  );
}
