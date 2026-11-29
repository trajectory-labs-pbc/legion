import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@legion/ui/components/select";
import type { ReactNode } from "react";
import type { Project } from "@/data/architecture-sources";

/** The project picker of a Settings form: every project as `KEY · Name`, and "Choose a project"
 *  until one is picked. The form refuses to send while none is. */
export function ProjectSelect({
  disabled,
  id,
  onChange,
  projects,
  value,
}: {
  disabled?: boolean;
  id: string;
  onChange: (project: string) => void;
  projects: readonly Project[];
  value: string;
}): ReactNode {
  const items = projects.map((project) => ({
    label: `${project.key} · ${project.name}`,
    value: project.key,
  }));
  return (
    <Select
      disabled={disabled}
      items={items}
      onValueChange={(picked) => onChange(picked ?? "")}
      required
      value={value === "" ? null : value}
    >
      <SelectTrigger className="w-full" id={id}>
        <SelectValue placeholder="Choose a project" />
      </SelectTrigger>
      <SelectContent>
        {items.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
