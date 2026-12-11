import type { Metadata } from "next";
import { SOURCES } from "@/lib/sources";
import { EditorialPreferences, SourceCollections } from "@/components/source-collections";
import { VideoSourceDescription, VideoSourceTopline } from "@/components/video-source-description";

export const metadata: Metadata = { title: "来源" };

export default function SourcesPage() {
  return (
    <>
      <section className="page-heading">
        <p className="eyebrow">SOURCES</p>
        <h1>来源管理</h1>
      </section>
      <EditorialPreferences />
      <SourceCollections videoCount={SOURCES.length}>
      <div className="source-list">
        {SOURCES.map((source) => (
          <article className="source-card" key={source.id}>
            <VideoSourceTopline priority={source.priority} phase={source.phase} category={source.category} />
            <h2><a href={source.homepage} target="_blank" rel="noreferrer">{source.name}</a></h2>
            <VideoSourceDescription id={source.id} category={source.category} />
          </article>
        ))}
      </div>
      </SourceCollections>
    </>
  );
}
