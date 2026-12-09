import { motion, useReducedMotion } from "motion/react";
import { UploadCloud } from "lucide-react";
import "./dashboard-hero-kpi.css";

interface DashboardOverviewHeroProps {
  hasLegacyLocalData: boolean;
  onMigrateLocalData: () => void;
}

/**
 * Minimal Dashboard top landmark: strips redundant title/subtitle and export/import chrome
 * while preserving the accessible heading landmark and optional legacy local-data migration.
 */
export function DashboardOverviewHero({
  hasLegacyLocalData,
  onMigrateLocalData,
}: DashboardOverviewHeroProps) {
  const reduced = useReducedMotion();

  if (!hasLegacyLocalData) {
    return <h1 className="sr-only text-2xl sm:text-3xl font-normal text-text-primary">Dashboard</h1>;
  }

  return (
    <div className="flex items-center justify-between gap-3">
      <h1 className="sr-only text-2xl sm:text-3xl font-normal text-text-primary">Dashboard</h1>

      <motion.button
        type="button"
        whileHover={reduced ? undefined : { y: -1, scale: 1.02 }}
        whileTap={reduced ? undefined : { scale: 0.97 }}
        onClick={onMigrateLocalData}
        className="cf-dash-pill-secondary cf-dash-allo-inside px-3.5 py-2 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
        title="Migrate local storage backup into your cloud workspace"
      >
        <UploadCloud size={14} strokeWidth={1.75} />
        <span>Migrate Local Data</span>
      </motion.button>
    </div>
  );
}
