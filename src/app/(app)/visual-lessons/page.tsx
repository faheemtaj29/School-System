"use client";
import { printCards } from "@/lib/printCards";
import { SyllabusPacks, type SyllabusUnit } from "@/components/learning/SyllabusPacks";
import { EarlyLessonPlayer, type InteractiveContent } from "@/components/EarlyLessonPlayer";
import { normalizeFlashcards, normalizeMatching, normalizeReading, normalizeRhyme, normalizeTyping } from "@/lib/lessonQuiz";
import { ACTIVITY_LABELS, STAGE_BY_KEY, activitiesForBand, activitiesInLesson, groupedActivities, publishChecklist, stageForAgeBand, type ActivityKey } from "@/lib/levelStages";
import { VISUAL_LESSON_PACKS } from "@/backend/data/visualLessonPacks";
import { useCallback, useEffect, useMemo, useState } from "react";
type Subject={_id:string;name:string}; type SchoolClass={_id:string;name:string;section:string;subjects:Subject[]};
type Lesson={_id:string;unit?:string;topic:string;summary:string;status:"draft"|"published";ageBand:"early"|"primary"|"middle"|"senior";language:"english"|"urdu"|"bilingual";videoUrl?:string;visualUrl?:string;audioUrl?:string;transcript?:string;interactive?:InteractiveContent}; type History={index:number;changedAt:string;topic:string;status:string};
type LessonProgress = { topic: string; students: number; completed: number; attempted: number; questions: { prompt: string; incorrect: number }[] };
type QuestionDraft = { prompt: string; choices: string; correctChoice: string };
type FlashcardDraft = { front: string; back: string };
type PairDraft = { left: string; right: string };
type Form={id:string;unit:string;topic:string;summary:string;status:Lesson["status"];ageBand:Lesson["ageBand"];language:Lesson["language"];videoUrl:string;visualUrl:string;audioUrl:string;transcript:string;symbol:string;word:string;sentence:string;spelling:string;prompt:string;choices:string;correctChoice:string;additionalQuestions:QuestionDraft[];flashcards:FlashcardDraft[];matching:PairDraft[];typing:string;reading:string;rhymeTitle:string;rhymeLines:string;tracing:boolean;memory:boolean};
const blank=():Form=>({id:"",unit:"",topic:"",summary:"",status:"draft",ageBand:"early",language:"bilingual",videoUrl:"",visualUrl:"",audioUrl:"",transcript:"",symbol:"",word:"",sentence:"",spelling:"",prompt:"",choices:"",correctChoice:"",additionalQuestions:[],flashcards:[],matching:[],typing:"",reading:"",rhymeTitle:"",rhymeLines:"",tracing:false,memory:false});
export default function LearningStudio(){const[previewed,setPreviewed]=useState(false);const[tab,setTab]=useState<"packs"|"lessons"|"history">("packs"),[classes,setClasses]=useState<SchoolClass[]>([]),[classId,setClassId]=useState(""),[subjectId,setSubjectId]=useState(""),[units,setUnits]=useState<SyllabusUnit[]>([]),[syllabusState,setSyllabusState]=useState<{ context: string; loading?: boolean; error?: string }>({ context: "" }),[lessons,setLessons]=useState<Lesson[]>([]),[history,setHistory]=useState<History[]>([]),[historyId,setHistoryId]=useState(""),[form,setForm]=useState<Form>(blank()),[pack,setPack]=useState("alphabet-a-e"),[publish,setPublish]=useState(false),[notice,setNotice]=useState(""),[busy,setBusy]=useState(false);const [progressId, setProgressId] = useState("");const [progress, setProgress] = useState<LessonProgress>();const cls=useMemo(()=>classes.find(x=>x._id===classId),[classes,classId]);
useEffect(()=>{const c=new AbortController();fetch("/api/classes",{signal:c.signal}).then(r=>r.json()).then(d=>{if(!c.signal.aborted){const x=d.classes||[];setClasses(x);setClassId(x[0]?._id||"")}}).catch(()=>{});return()=>c.abort()},[]);useEffect(()=>setSubjectId(cls?.subjects?.[0]?._id||""),[cls]);
const load = useCallback(async (signal?: AbortSignal) => {
  if (!classId || !subjectId || !cls?.subjects.some(subject => subject._id === subjectId)) return;
  try {
    const response = await fetch(`/api/learning/visual-lessons?classId=${classId}&subjectId=${subjectId}`, { signal });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not load lessons.");
    if (!signal?.aborted) setLessons(data.lessons || []);
  } catch (error) {
    if (!signal?.aborted) setNotice(error instanceof Error ? error.message : "Could not load lessons.");
  }
}, [classId, subjectId, cls]);
useEffect(() => {
  const controller = new AbortController();
  setLessons([]);
  const context = classId + ":" + subjectId;
  setUnits([]);
  setSyllabusState({ context, loading: Boolean(classId && subjectId) });
  setForm(blank());
  setHistory([]);
  setHistoryId("");
  setProgressId("");
  setProgress(undefined);
  void load(controller.signal);
  if (classId && cls?.subjects.some(subject => subject._id === subjectId)) {
    fetch(`/api/learning/topics?classId=${classId}&subjectId=${subjectId}`, { signal: controller.signal })
      .then(async response => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not load this class syllabus.");
        if (!controller.signal.aborted) {
          setUnits(data.syllabus?.units || []);
          setSyllabusState({ context });
        }
      })
      .catch(error => {
        if (!controller.signal.aborted) setSyllabusState({ context, error: error.message || "Could not load this class syllabus." });
      });
  }
  return () => controller.abort();
}, [classId, subjectId, cls, load]);
useEffect(() => {
  if (!progressId || !classId || !subjectId) return;
  const controller = new AbortController();
  const params = new URLSearchParams({ classId, subjectId, progress: progressId });
  fetch(`/api/learning/visual-lessons?${params}`, { signal: controller.signal })
    .then(async response => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load progress.");
      if (!controller.signal.aborted) setProgress(data);
    })
    .catch(error => {
      if (!controller.signal.aborted) setNotice(error.message);
    });
  return () => controller.abort();
}, [classId, subjectId, progressId]);
const set=<K extends keyof Form>(k:K,v:Form[K])=>setForm(p=>({...p,[k]:v}));
useEffect(()=>{setPreviewed(false)},[form.id]);
const edit=(x:Lesson)=>{setForm({id:x._id,unit:x.unit||"",topic:x.topic,summary:x.summary,status:x.status,ageBand:x.ageBand,language:x.language,videoUrl:x.videoUrl||"",visualUrl:x.visualUrl||"",audioUrl:x.audioUrl||"",transcript:x.transcript||"",symbol:x.interactive?.symbol||"",word:x.interactive?.word||"",sentence:x.interactive?.sentence||"",spelling:x.interactive?.spelling||"",prompt:x.interactive?.prompt||"",choices:x.interactive?.choices?.join(", ")||"",correctChoice:x.interactive?.correctChoice||"",additionalQuestions:(x.interactive?.additionalQuestions || []).map(question => ({ ...question, correctChoice: question.correctChoice || "", choices: question.choices.join(", ") })),flashcards:(x.interactive?.flashcards || []).map(card => ({ ...card })),matching:(x.interactive?.matching || []).map(pair => ({ ...pair })),typing:(x.interactive?.typing || []).map(item => item.hint ? item.target + " | " + item.hint : item.target).join("\n"),reading:(x.interactive?.reading || []).join("\n\n"),rhymeTitle:x.interactive?.rhyme?.title||"",rhymeLines:(x.interactive?.rhyme?.lines || []).join("\n"),tracing:Boolean(x.interactive?.tracing),memory:Boolean(x.interactive?.memory)});setTab("lessons");window.scrollTo({top:0,behavior:"smooth"})};
async function install(){setBusy(true);try{const r=await fetch("/api/learning/starter-pack",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({classId,subjectId,pack,publish})}),d=await r.json();if(!r.ok)throw new Error(d.error);setNotice(`${d.created} lessons installed; ${d.skipped} already existed.`);await load()}catch(e){setNotice(e instanceof Error?e.message:"Could not install pack.")}finally{setBusy(false)}}
async function save(){
  const additionalQuestions = form.additionalQuestions.map(normalizeQuestion);
  if (additionalQuestions.some(question => !question.prompt || question.choices.length < 2 || question.choices.length > 6 || !question.choices.includes(question.correctChoice))) { setNotice("Each additional question needs a prompt, 2–6 distinct choices and a correct choice."); return; }
  const choices=[...new Set(form.choices.split(",").map(x=>x.trim()).filter(Boolean))];
  if(form.prompt.trim()&&(choices.length<2||choices.length>6||!form.correctChoice.trim()||!choices.includes(form.correctChoice.trim()))){setNotice("For an interactive question, add 2–6 different choices and choose the correct answer from that list.");return}
  if(!form.prompt.trim()&&(choices.length||form.correctChoice.trim())){setNotice("Add a question before entering its choices or correct answer.");return}
  const rawFlashcards = form.flashcards.filter(card => card.front.trim() || card.back.trim());
  const flashcards = normalizeFlashcards(form.flashcards);
  if (rawFlashcards.length !== flashcards.length) { setNotice("Each flashcard needs a front and a back, and each front can appear once."); return; }
  const rawPairs = form.matching.filter(pair => pair.left.trim() || pair.right.trim());
  const matching = normalizeMatching(form.matching);
  if (rawPairs.length !== matching.length) { setNotice("Each matching pair needs both sides; left and right items must be unique."); return; }
  const typing = parseTyping(form.typing);
  if (form.typing.split("\n").filter(line => line.trim()).length !== typing.length) { setNotice("Typing practice: one word or sentence per line, up to 10 lines, each line once (200 letters at most)."); return; }
  const reading = normalizeReading(form.reading.split(/\n\s*\n/));
  const rhyme = normalizeRhyme({ title: form.rhymeTitle, lines: form.rhymeLines.split("\n") });
  if ((form.rhymeTitle.trim() || form.rhymeLines.trim()) && !rhyme) { setNotice("A rhyme needs a title and at least one line."); return; }
  if (form.tracing && !form.symbol.trim()) { setNotice("Tracing needs a symbol, for example A or ا."); return; }
  if (form.memory && matching.length < 2) { setNotice("The memory game needs at least 2 matching pairs. Add them under Matching pairs."); return; }
  const extras = Boolean(typing.length || reading.length || rhyme || form.tracing || form.memory);
  setBusy(true);
  try{
    const r=await fetch("/api/learning/visual-lessons",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:form.id||undefined,classId,subjectId,unit:form.unit,topic:form.topic,summary:form.summary,status:form.status,ageBand:form.ageBand,language:form.language,videoUrl:form.videoUrl,visualUrl:form.visualUrl,audioUrl:form.audioUrl,transcript:form.transcript,practice:[],interactive:[form.symbol, form.word, form.sentence, form.spelling, form.prompt].some(value => value.trim()) || form.additionalQuestions.length || flashcards.length || matching.length || extras ?{symbol:form.symbol,word:form.word,sentence:form.sentence,spelling:form.spelling,prompt:form.prompt,choices,correctChoice:form.correctChoice,additionalQuestions,flashcards,matching,...(typing.length?{typing}:{}),...(reading.length?{reading}:{}),...(rhyme?{rhyme}:{}),...(form.tracing?{tracing:true}:{}),...(form.memory?{memory:true}:{})}:undefined})});
    const d=await r.json();
    if(!r.ok)throw new Error(d.error);
    setNotice(form.id?"Lesson updated. A recoverable version was saved.":"Lesson saved.");
    setForm(blank());
    await load();
  }catch(e){setNotice(e instanceof Error?e.message:"Could not save lesson.")}
  finally{setBusy(false)}
}
async function uploadLessonFile(field:"videoUrl"|"visualUrl"|"audioUrl",file:File){
  setBusy(true);setNotice("");
  try{
    const body=new FormData();
    body.append("kind","visual");
    body.append("file",file);
    const r=await fetch("/api/uploads/lecture",{method:"POST",body});
    const d=await r.json();
    if(!r.ok)throw new Error(d.error||"Could not upload this file.");
    set(field,d.url);
    setNotice(`${file.name} uploaded. Save the lesson to keep it.`);
  }catch(e){setNotice(e instanceof Error?e.message:"Could not upload this file.")}
  finally{setBusy(false)}
}
async function openHistory(id:string){const r=await fetch(`/api/learning/visual-lessons?classId=${classId}&subjectId=${subjectId}&history=${id}`),d=await r.json();if(r.ok){setHistoryId(id);setHistory(d.history||[]);setTab("history")}}async function restore(revisionIndex:number){if(!confirm("Restore this version? Your current lesson will remain in history."))return;const r=await fetch("/api/learning/visual-lessons",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({restoreId:historyId,revisionIndex,classId,subjectId})}),d=await r.json();setNotice(r.ok?"Previous version restored. The former version is still recoverable.":d.error||"Could not restore.");if(r.ok)await load()}
const topics = [...new Set(units
  .filter(unit => !form.unit || unit.title === form.unit)
  .flatMap(unit => unit.topics.map(topic => topic.trim()))
  .filter(Boolean))];
return <div className="stack-lg learning-studio"><section className="learning-hero"><div><span className="learning-eyebrow">CURRICULUM STUDIO</span><h1>Build learning students enjoy</h1><p>Create, publish and safely improve every lesson—from A for Apple to senior classes.</p><div className="learning-hero-points"><span>✓ Syllabus aligned</span><span>✓ Student ready</span><span>✓ Version protected</span></div></div><div className="learning-hero-stat"><strong>{lessons.length}</strong><span>Lessons in this subject</span></div></section><section className="learning-workspace"><div className="learning-context"><div><span>WORKING ON</span><b>{cls?.name||"Choose a class"}{cls?.section?` · ${cls.section}`:""}</b></div><label>Class<select value={classId} onChange={e=>setClassId(e.target.value)}>{classes.map(x=><option key={x._id} value={x._id}>{x.name} {x.section}</option>)}</select></label><label>Subject<select value={subjectId} onChange={e=>setSubjectId(e.target.value)}>{cls?.subjects.map(x=><option key={x._id} value={x._id}>{x.name}</option>)}</select></label></div><div className="learning-tabs"><button className={tab==="packs"?"active":""} onClick={()=>setTab("packs")}><i>1</i>Class Packs</button><button className={tab==="lessons"?"active":""} onClick={()=>setTab("lessons")}><i>2</i>Lessons <em>{lessons.length}</em></button><button className={tab==="history"?"active":""} onClick={()=>setTab("history")}><i>3</i>History</button></div><div className="learning-content">
{tab==="packs"&&<div className="learning-pack">
  <SyllabusPacks<Lesson>
    key={classId + ":" + subjectId}
    classId={classId}
    subjectId={subjectId}
    units={syllabusState.context === classId + ":" + subjectId ? units : []}
    lessons={lessons}
    loading={syllabusState.context !== classId + ":" + subjectId || Boolean(syllabusState.loading)}
    error={syllabusState.error}
    onOpen={lesson => { edit(lesson); void load(); }}
  />
  <div className="learning-section-title"><span className="learning-icon">✦</span><div><h2>Shared starter packs</h2><p>Original syllabus-friendly content for early, primary and middle grades. Review every lesson before publishing.</p></div></div><div className="learning-pack-card"><div className="pack-art">Aa<br/><small>123</small></div><div><label>Choose content pack<select value={pack} onChange={e=>setPack(e.target.value)}>{VISUAL_LESSON_PACKS.map(item=><option key={item.key} value={item.key}>{item.title}</option>)}</select></label>{VISUAL_LESSON_PACKS.filter(item=>item.key===pack).map(item=><div key={item.key} className="learning-pack-summary"><b>{item.level} · {item.language} · {item.lessons.length} lessons</b><p>{item.coverage}</p><small>Recommended subject: {item.recommendedSubject}</small><details><summary>Preview lessons</summary><ol>{item.lessons.map(lesson=><li key={lesson.key}>{lesson.topic}: {lesson.prompt}</li>)}</ol></details></div>)}<label className="learning-check"><input type="checkbox" checked={publish} onChange={e=>setPublish(e.target.checked)}/><span><b>Publish immediately</b><small>Students can see these lessons straight away.</small></span></label><button className="btn-primary" disabled={busy||!classId||!subjectId} onClick={()=>void install()}>{busy?"Installing…":"Install learning pack"}</button></div></div></div>}
{tab==="lessons"&&<div className="site-form"><div className="section-heading"><div><h2>{form.id?"Edit lesson":"Create lesson"}</h2><p>{form.id?"Saving creates a recoverable prior version.":"Choose a syllabus topic where available, then add the learning experience."}</p></div>{form.id&&<button className="btn-ghost" onClick={()=>setForm(blank())}>Cancel edit</button>}</div><LevelBar form={form} set={set} previewed={previewed}/><div className="site-form-grid"><label>Syllabus unit<select value={form.unit} onChange={e=>set("unit",e.target.value)}><option value="">Choose unit / custom</option>{units.map(x=><option key={`${x.no}-${x.title}`} value={x.title}>{x.no?`${x.no}. `:""}{x.title}</option>)}</select></label><label>Topic<select value={form.topic} onChange={e=>set("topic",e.target.value)}><option value="">Choose topic / type below</option>{topics.map(topic => <option key={topic} value={topic}>{topic}</option>)}</select></label><label>Or type topic<input value={form.topic} onChange={e=>set("topic",e.target.value)} placeholder="A for Apple"/></label><label>Student level<select value={form.ageBand} onChange={e=>set("ageBand",e.target.value as Form["ageBand"])}><option value="early">Early years</option><option value="primary">Primary</option><option value="middle">Middle</option><option value="senior">Senior</option></select></label><label>Language<select value={form.language} onChange={e=>set("language",e.target.value as Form["language"])}><option value="bilingual">English + Urdu</option><option value="english">English</option><option value="urdu">Urdu</option></select></label><label>Status<select value={form.status} onChange={e=>set("status",e.target.value as Form["status"])}><option value="draft">Draft — staff only</option><option value="published">Published — student visible</option></select></label></div><label>Lesson explanation<textarea value={form.summary} onChange={e=>set("summary",e.target.value)} placeholder="What the student will learn and how to practise it."/></label><div className="site-form-grid"><label>Video URL or upload<input type="url" value={form.videoUrl} onChange={e=>set("videoUrl",e.target.value)} placeholder="https://…"/><input type="file" accept="video/*" className="learning-file-input" aria-label="Upload lesson video" onChange={e=>{const file=e.target.files?.[0];if(file)void uploadLessonFile("videoUrl",file);e.currentTarget.value=""}}/><small>MP4, WebM or MOV · up to 50 MB</small></label><label>Image / animation URL or upload<input type="url" value={form.visualUrl} onChange={e=>set("visualUrl",e.target.value)} placeholder="https://…"/><input type="file" accept="image/*" className="learning-file-input" aria-label="Upload lesson image" onChange={e=>{const file=e.target.files?.[0];if(file)void uploadLessonFile("visualUrl",file);e.currentTarget.value=""}}/><small>PNG, JPG, GIF or WebP · up to 50 MB</small></label><label>Audio narration URL or upload<input type="url" value={form.audioUrl} onChange={e=>set("audioUrl",e.target.value)} placeholder="https://…"/><input type="file" accept="audio/*" className="learning-file-input" aria-label="Upload lesson narration" onChange={e=>{const file=e.target.files?.[0];if(file)void uploadLessonFile("audioUrl",file);e.currentTarget.value=""}}/><small>MP3, M4A, WAV or OGG · up to 50 MB</small></label></div><div className="site-form-grid"><label>Click symbol<input value={form.symbol} onChange={e=>set("symbol",e.target.value)} placeholder="A a"/></label><label>Spoken word<input value={form.word} onChange={e=>set("word",e.target.value)} placeholder="Apple"/></label></div><label>Read-aloud sentence / instruction<input value={form.sentence} onChange={e=>set("sentence",e.target.value)} placeholder="A is for Apple."/></label><label>Spelling (optional)<input value={form.spelling} onChange={e=>set("spelling",e.target.value)} placeholder="A-P-P-L-E"/></label><div className="site-form-grid"><label>Interactive question (optional)<input value={form.prompt} onChange={e=>set("prompt",e.target.value)} placeholder="Which word starts with A?"/></label><label>Choices, comma separated<input value={form.choices} onChange={e=>set("choices",e.target.value)} placeholder="Apple, Ball, Cat"/></label><label>Correct choice<input value={form.correctChoice} onChange={e=>set("correctChoice",e.target.value)} placeholder="Apple"/></label></div><FlashcardsEditor cards={form.flashcards} onChange={cards => set("flashcards", cards)} /><MatchingEditor pairs={form.matching} onChange={pairs => set("matching", pairs)} /><LessonExtrasEditor form={form} set={set} /><AdditionalQuestions questions={form.additionalQuestions} onChange={questions => set("additionalQuestions", questions)} />{[form.symbol, form.word, form.sentence, form.spelling, form.prompt, form.typing, form.reading, form.rhymeTitle].some(value => value.trim()) || form.tracing || form.memory || form.additionalQuestions.length || form.flashcards.length || form.matching.length ? <details onToggle={event => { if ((event.currentTarget as HTMLDetailsElement).open) setPreviewed(true); }}><summary>Preview student activity</summary><div className="student-phone" role="group" aria-label="Student phone preview"><div className="student-phone-bar" aria-hidden="true"/><EarlyLessonPlayer key={JSON.stringify([form.symbol, form.word, form.sentence, form.spelling, form.prompt, form.choices, form.correctChoice, form.language, form.additionalQuestions, form.flashcards, form.matching, form.audioUrl, form.typing, form.reading, form.rhymeTitle, form.rhymeLines, form.tracing, form.memory])} item={{ ...form, choices: [...new Set(form.choices.split(",").map(choice => choice.trim()).filter(Boolean))], correctChoice: form.correctChoice.trim(), additionalQuestions: form.additionalQuestions.map(normalizeQuestion), flashcards: normalizeFlashcards(form.flashcards), matching: normalizeMatching(form.matching), ...extrasFromForm(form) }} language={form.language} /></div></details> : null}<label>Teacher transcript / notes (optional)<textarea value={form.transcript} onChange={e=>set("transcript",e.target.value)}/></label><button className="btn-primary" disabled={busy||!classId||!subjectId||!form.topic||form.summary.trim().length<10} onClick={()=>void save()}>{busy?"Saving…":form.id?"Update lesson":"Save lesson"}</button>{progress ? <section aria-label="Lesson progress"><h3>{progress.topic}</h3><p>{progress.completed} / {progress.students} completed · {progress.attempted} students attempted this quiz</p>{progress.attempted ? <ul>{progress.questions.map((question, index) => <li key={index}>{question.prompt} · {question.incorrect} incorrect</li>)}</ul> : null}</section> : null}{lessons.length>0&&<button className="btn-ghost" onClick={()=>{if(!printCards(lessons as never[],(cls?.name||"Class")+" — colour cards and rhymes"))setNotice("Allow pop-ups for this page to print.")}}>Print all cards for this subject</button>}<div className="career-job-grid">{lessons.map(x=><article key={x._id} className="career-job-card"><div><span className={`career-status ${x.status}`}>{x.status}</span><h3>{x.topic}</h3><p>{x.unit||"No curriculum unit"}</p></div><div className="card-actions"><button className="btn-ghost" onClick={()=>edit(x)}>Edit</button><button className="btn-ghost" onClick={()=>{if(!printCards([x as never],(x.unit||x.topic)+" — cards"))setNotice("Allow pop-ups for this page to print.")}}>Print cards</button><button className="btn-ghost" onClick={async()=>{if(!window.confirm("Delete the lesson \""+x.topic+"\"? This cannot be undone."))return;const r=await fetch("/api/learning/visual-lessons?id="+x._id+"&classId="+classId+"&subjectId="+subjectId,{method:"DELETE"});const d=await r.json().catch(()=>({}));setNotice(r.ok?"Lesson deleted.":(d.error||"Lesson could not be deleted."));if(form.id===x._id)setForm(blank());void load()}}>Delete</button><button className="btn-ghost" onClick={()=>void openHistory(x._id)}>History</button><button type="button" className="btn-ghost" onClick={() => { setProgress(undefined); setProgressId(x._id === progressId ? "" : x._id); }}>Progress</button></div></article>)}</div></div>}
{tab==="history"&&<div className="learning-history"><div className="learning-section-title"><span className="learning-icon">↺</span><div><h2>Version history</h2><p>Every change is retained. Restore a previous version without losing the latest one.</p></div></div>{history.length?history.map(x=><div className="career-job-card" key={x.index}><div><b>{x.topic}</b><p>{x.status} · {new Date(x.changedAt).toLocaleString()}</p></div><button className="btn-ghost" onClick={()=>void restore(x.index)}>Restore this version</button></div>):<p className="career-empty">Choose a lesson’s History button in the Lessons tab.</p>}</div>}{notice&&<p className="learning-notice" role="status">{notice}</p>}</div></section></div>}


function normalizeQuestion(question: QuestionDraft) {
  return {
    prompt: question.prompt.trim(),
    choices: [...new Set(question.choices.split(",").map(choice => choice.trim()).filter(Boolean))],
    correctChoice: question.correctChoice.trim(),
  };
}

function AdditionalQuestions({ questions, onChange }: {
  questions: QuestionDraft[];
  onChange: (value: QuestionDraft[]) => void;
}) {
  function update(index: number, key: keyof QuestionDraft, value: string) {
    onChange(questions.map((question, position) => position === index ? { ...question, [key]: value } : question));
  }

  function moveUp(index: number) {
    const next = [...questions];
    [next[index - 1], next[index]] = [next[index], next[index - 1]];
    onChange(next);
  }

  return (
    <div className="stack" id="lesson-act-quiz">
      {questions.map((question, index) => (
        <fieldset key={index} className="site-form-grid">
          <legend>Additional question {index + 1}</legend>
          <label>Question<input value={question.prompt} onChange={event => update(index, "prompt", event.target.value)} /></label>
          <label>Choices, comma separated<input value={question.choices} onChange={event => update(index, "choices", event.target.value)} /></label>
          <label>Correct choice<input value={question.correctChoice} onChange={event => update(index, "correctChoice", event.target.value)} /></label>
          <div className="row-actions">
            <button type="button" className="btn-ghost" disabled={index === 0} onClick={() => moveUp(index)}>Move up</button>
            <button type="button" className="btn-ghost" onClick={() => onChange(questions.filter((_, position) => position !== index))}>Remove question</button>
          </div>
        </fieldset>
      ))}
      <button type="button" className="btn-ghost" disabled={questions.length >= 9} onClick={() => onChange([...questions, { prompt: "", choices: "", correctChoice: "" }])}>Add quiz question</button>
    </div>
  );
}

function FlashcardsEditor({ cards, onChange }: {
  cards: FlashcardDraft[];
  onChange: (value: FlashcardDraft[]) => void;
}) {
  function update(index: number, key: keyof FlashcardDraft, value: string) {
    onChange(cards.map((card, position) => position === index ? { ...card, [key]: value } : card));
  }

  return (
    <div className="stack" id="lesson-act-flashcards">
      <div className="learning-section-title"><span className="learning-icon">▭</span><div><h3>Flashcards</h3><p>Front prompts that reveal the answer when a student taps.</p></div></div>
      {cards.map((card, index) => (
        <fieldset key={index} className="site-form-grid">
          <legend>Flashcard {index + 1}</legend>
          <label>Front<input value={card.front} maxLength={300} onChange={event => update(index, "front", event.target.value)} placeholder="Apple" /></label>
          <label>Back<input value={card.back} maxLength={1000} onChange={event => update(index, "back", event.target.value)} placeholder="A fruit that grows on a tree" /></label>
          <div className="row-actions">
            <button type="button" className="btn-ghost" disabled={index === 0} onClick={() => { const next = [...cards]; [next[index - 1], next[index]] = [next[index], next[index - 1]]; onChange(next); }}>Move up</button>
            <button type="button" className="btn-ghost" onClick={() => onChange(cards.filter((_, position) => position !== index))}>Remove card</button>
          </div>
        </fieldset>
      ))}
      <button type="button" className="btn-ghost" disabled={cards.length >= 20} onClick={() => onChange([...cards, { front: "", back: "" }])}>Add flashcard</button>
    </div>
  );
}

function MatchingEditor({ pairs, onChange }: {
  pairs: PairDraft[];
  onChange: (value: PairDraft[]) => void;
}) {
  function update(index: number, key: keyof PairDraft, value: string) {
    onChange(pairs.map((pair, position) => position === index ? { ...pair, [key]: value } : pair));
  }

  return (
    <div className="stack" id="lesson-act-matching">
      <div className="learning-section-title"><span className="learning-icon">⇄</span><div><h3>Matching pairs</h3><p>Students pair each left item with its partner from a shuffled right column.</p></div></div>
      {pairs.map((pair, index) => (
        <fieldset key={index} className="site-form-grid">
          <legend>Matching pair {index + 1}</legend>
          <label>Left item<input value={pair.left} maxLength={300} onChange={event => update(index, "left", event.target.value)} placeholder="Apple" /></label>
          <label>Right match<input value={pair.right} maxLength={300} onChange={event => update(index, "right", event.target.value)} placeholder="Fruit" /></label>
          <div className="row-actions">
            <button type="button" className="btn-ghost" disabled={index === 0} onClick={() => { const next = [...pairs]; [next[index - 1], next[index]] = [next[index], next[index - 1]]; onChange(next); }}>Move up</button>
            <button type="button" className="btn-ghost" onClick={() => onChange(pairs.filter((_, position) => position !== index))}>Remove pair</button>
          </div>
        </fieldset>
      ))}
      <button type="button" className="btn-ghost" disabled={pairs.length >= 12} onClick={() => onChange([...pairs, { left: "", right: "" }])}>Add matching pair</button>
    </div>
  );
}

/** Teacher fields for the rhyme, tracing, reading and typing activities. All optional. */
function LessonExtrasEditor({ form, set }: { form: Form; set: <K extends keyof Form>(key: K, value: Form[K]) => void }) {
  return (
    <fieldset className="lesson-extras">
      <legend>More activities (optional)</legend>
      <div className="site-form-grid">
        <label>Rhyme or song title<input id="lesson-act-rhyme" value={form.rhymeTitle} onChange={event => set("rhymeTitle", event.target.value)} placeholder="Five Little Ducks" /></label>
        <label>Rhyme lines, one per line<textarea rows={4} value={form.rhymeLines} onChange={event => set("rhymeLines", event.target.value)} placeholder="Write the lines your class sings. Add the audio above." /></label>
        <label>Reading pages, separate pages with a blank line<textarea id="lesson-act-reading" rows={4} value={form.reading} onChange={event => set("reading", event.target.value)} placeholder="Page one text&#10;&#10;Page two text" /></label>
        <label>Typing practice, one word or sentence per line<textarea id="lesson-act-typing" rows={4} value={form.typing} onChange={event => set("typing", event.target.value)} placeholder={"Apple\nآم | mango\nThe cat sat"} /></label>
      </div>
      <label className="learning-check"><input type="checkbox" checked={form.tracing} onChange={event => set("tracing", event.target.checked)} /><span><b>Letter tracing</b><small>Children trace the symbol above with a finger or mouse.</small></span></label>
      <label className="learning-check"><input type="checkbox" checked={form.memory} onChange={event => set("memory", event.target.checked)} /><span><b>Memory game</b><small>Children flip tiles to find each matching pair. Uses the Matching pairs above (at least 2).</small></span></label>
    </fieldset>
  );
}

function parseTyping(text: string) {
  return normalizeTyping(text.split("\n").map(line => { const [target, ...hint] = line.split("|"); return { target: target ?? "", hint: hint.join("|") }; }));
}

/** Typed activity fields for the student preview, built from the same text boxes used to save. */
function extrasFromForm(form: Form) {
  const typing = parseTyping(form.typing);
  const reading = normalizeReading(form.reading.split(/\n\s*\n/));
  return {
    typing: typing.length ? typing : undefined,
    reading: reading.length ? reading : undefined,
    rhyme: normalizeRhyme({ title: form.rhymeTitle, lines: form.rhymeLines.split("\n") }),
    tracing: form.tracing || undefined,
    memory: form.memory || undefined,
  };
}

/** Level bar, activity overview and publish checklist. Reads the same level descriptions as Programs and the journey. */
function LevelBar({ form, set, previewed }: { form: Form; set: <K extends keyof Form>(key: K, value: Form[K]) => void; previewed: boolean }) {
  const levels: { value: Form["ageBand"]; label: string; color: string; tint: string; ink: string }[] = [
    { ...STAGE_BY_KEY.play, value: "early", label: "Play and Nursery" },
    { ...STAGE_BY_KEY.primary, value: "primary", label: "Primary" },
    { ...STAGE_BY_KEY.middle, value: "middle", label: "Middle" },
    { ...STAGE_BY_KEY.middle, value: "senior", label: "Secondary" },
  ];
  const typing = parseTyping(form.typing);
  const present = new Set<ActivityKey>(activitiesInLesson({
    prompt: form.prompt.trim(), additionalQuestions: form.additionalQuestions.filter(question => question.prompt.trim()),
    flashcards: normalizeFlashcards(form.flashcards), matching: normalizeMatching(form.matching), typing,
    reading: normalizeReading(form.reading.split(/\n\s*\n/)), rhyme: normalizeRhyme({ title: form.rhymeTitle, lines: form.rhymeLines.split("\n") }),
    tracing: form.tracing, memory: form.memory,
  }));
  const media = [form.videoUrl, form.visualUrl, form.audioUrl].filter(value => value.trim()).length;
  const recommended = activitiesForBand(form.ageBand);
  const others = (Object.keys(ACTIVITY_LABELS) as ActivityKey[]).filter(key => !recommended.includes(key));
  const stage = stageForAgeBand(form.ageBand);
  /** Clicking an activity adds it (tracing, memory) or jumps to the place where it is filled in. */
  function jump(key: ActivityKey) {
    if (key === "tracing") { set("tracing", !form.tracing); return; }
    if (key === "memory") { set("memory", !form.memory); return; }
    const target = document.getElementById(`lesson-act-${key}`);
    if (!target) return;
    target.scrollIntoView({ behavior: "smooth", block: "center" });
    const field = target.matches("input,textarea") ? target : target.querySelector("input,textarea");
    (field as HTMLElement | null)?.focus({ preventScroll: true });
  }
  const chip = (key: ActivityKey, extra: string) => (
    <button key={key} type="button" className={extra} aria-label={`${present.has(key) ? "Edit" : "Add"} ${ACTIVITY_LABELS[key].label}`} onClick={() => jump(key)}>{present.has(key) ? "✓ " : "+ "}{ACTIVITY_LABELS[key].label}</button>
  );
  const checklist = publishChecklist({ topic: form.topic, summary: form.summary, activities: present.size + media, previewed });
  return (
    <div className="level-bar">
      <div className="level-bar-row" role="group" aria-label="Student level">
        <b>Level</b>
        {levels.map(level => (
          <button key={level.value} type="button" aria-pressed={form.ageBand === level.value} onClick={() => set("ageBand", level.value)}
            style={form.ageBand === level.value ? { background: level.color, color: "#fff", borderColor: level.color } : { background: level.tint, color: level.ink, borderColor: level.tint }}>{level.label}</button>
        ))}
        <small>{stage.label}: the activities that suit this level are listed first.</small>
      </div>
      <div className="level-bar-activities">
        {groupedActivities(recommended).map(entry => (
          <div key={entry.group}>
            <small>{entry.group}</small>
            {entry.items.map(key => chip(key, present.has(key) ? "has" : ""))}
          </div>
        ))}
        {others.length ? <div><small>Also available</small>{others.map(key => chip(key, present.has(key) ? "has" : "other"))}</div> : null}
      </div>
      <div className="level-bar-check"><b>Before publishing</b>{checklist.map(item => <span key={item.label} className={item.done ? "done" : "todo"}>{item.done ? "Done: " : "To do: "}{item.label}</span>)}</div>
    </div>
  );
}
