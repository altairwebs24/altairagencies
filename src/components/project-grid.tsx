import { ArrowUpRight, Globe2 } from "lucide-react";

import type { Tables } from "@/integrations/supabase/types";
import { projectInitials } from "@/lib/business-rules";
import { getProjectThumbnailUrl } from "@/lib/project-images";

type Project = Tables<"projects">;

function ProjectCard({ project }: { project: Project }) {
  const thumb = getProjectThumbnailUrl(project.thumb_key);

  return (
    <a
      className="agency-project-card"
      href={project.url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Visit ${project.name} website`}
    >
      <div className="agency-project-image">
        {thumb ? (
          <img src={thumb} alt={`Screenshot of ${project.name}`} loading="lazy" />
        ) : (
          <div className="agency-project-fallback" aria-hidden="true">
            <span>{projectInitials(project.name)}</span>
            <Globe2 />
          </div>
        )}
      </div>
      <div className="agency-project-meta">
        <h3>{project.name}</h3>
        <span>Visit live site <ArrowUpRight aria-hidden="true" /></span>
      </div>
    </a>
  );
}

export function ProjectGrid({ projects }: { projects: Project[] }) {
  if (projects.length === 0) {
    return <p className="agency-muted">Projects coming soon.</p>;
  }

  return (
    <div className="agency-project-grid">
      {projects.map((project) => <ProjectCard key={project.id} project={project} />)}
    </div>
  );
}