import type { Entry, Kind, Profile } from "../types";
import type { AppSettings } from "./types";

const KINDS: Kind[] = ["income", "expenses", "assets", "liabilities", "goals"];

export interface ExportBundle {
  exportedAt: string;
  app: "MoneyTwin";
  version: "1.0.0";
  profile: Profile;
  simulations: unknown[];
  stressTests: unknown[];
  settings: AppSettings;
}

export function buildExportBundle(profile: Profile, settings: AppSettings): ExportBundle {
  const readList = (key: string): unknown[] => {
    try {
      const parsed = JSON.parse(localStorage.getItem(key) ?? "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };

  return {
    exportedAt: new Date().toISOString(),
    app: "MoneyTwin",
    version: "1.0.0",
    profile,
    simulations: readList("moneytwin-simulations"),
    stressTests: readList("moneytwin-stress-scenarios"),
    settings,
  };
}

export function exportProfileToCSV(profile: Profile): string {
  const header = "kind,id,name,category,amount,frequency,emi,contribution,saved,date";
  const esc = (val: unknown) => `"${String(val ?? "").replace(/"/g, '""')}"`;
  const rows: string[] = [header];

  for (const kind of KINDS) {
    for (const e of profile[kind]) {
      rows.push(
        [
          esc(kind),
          esc(e.id),
          esc(e.name),
          esc(e.category),
          e.amount,
          esc(e.frequency ?? ""),
          e.emi ?? "",
          e.contribution ?? "",
          e.saved ?? "",
          esc(e.date ?? ""),
        ].join(",")
      );
    }
  }
  return rows.join("\n");
}

export function triggerFileDownload(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export interface ParsedImportRecord {
  kind: Kind;
  entry: Entry;
  isDuplicate: boolean;
}

export interface ImportValidationResult {
  validRecords: ParsedImportRecord[];
  errors: string[];
  duplicateCount: number;
}

function isDuplicateEntry(existing: Entry[], candidate: Entry): boolean {
  return existing.some(
    (e) =>
      e.id === candidate.id ||
      (e.name.toLowerCase() === candidate.name.toLowerCase() &&
        e.category === candidate.category &&
        e.amount === candidate.amount)
  );
}

export function parseAndValidateImport(
  filename: string,
  rawText: string,
  existingProfile: Profile
): ImportValidationResult {
  const errors: string[] = [];
  const validRecords: ParsedImportRecord[] = [];
  let duplicateCount = 0;

  if (filename.toLowerCase().endsWith(".json")) {
    try {
      const parsed = JSON.parse(rawText);
      const sourceProfile: Partial<Profile> = parsed?.profile ?? parsed;

      if (!sourceProfile || typeof sourceProfile !== "object") {
        return {
          validRecords: [],
          errors: ["JSON file does not contain a valid MoneyTwin profile object."],
          duplicateCount: 0,
        };
      }

      for (const kind of KINDS) {
        const list = sourceProfile[kind];
        if (!Array.isArray(list)) continue;
        list.forEach((rawItem, idx) => {
          if (!rawItem || typeof rawItem !== "object") {
            errors.push(`${kind}[${idx}]: Invalid entry object.`);
            return;
          }
          const name = String(rawItem.name ?? "").trim();
          const amount = Number(rawItem.amount);
          if (!name) {
            errors.push(`${kind}[${idx}]: Missing name.`);
            return;
          }
          if (!(amount > 0)) {
            errors.push(`${kind} "${name}": Amount must be greater than 0.`);
            return;
          }
          const entry: Entry = {
            id: String(rawItem.id || crypto.randomUUID()),
            name,
            category: String(rawItem.category || "Other"),
            amount,
            frequency: rawItem.frequency ? String(rawItem.frequency) : undefined,
            emi: rawItem.emi !== undefined ? Number(rawItem.emi) : undefined,
            contribution:
              rawItem.contribution !== undefined ? Number(rawItem.contribution) : undefined,
            saved: rawItem.saved !== undefined ? Number(rawItem.saved) : undefined,
            date: rawItem.date ? String(rawItem.date) : undefined,
          };
          const dup = isDuplicateEntry(existingProfile[kind], entry);
          if (dup) duplicateCount += 1;
          validRecords.push({ kind, entry, isDuplicate: dup });
        });
      }
    } catch {
      errors.push("Invalid JSON syntax. Please upload a valid MoneyTwin JSON export.");
    }
  } else if (filename.toLowerCase().endsWith(".csv")) {
    const lines = rawText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) {
      return {
        validRecords: [],
        errors: ["CSV file must include a header row and at least one data row."],
        duplicateCount: 0,
      };
    }

    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i]
        .split(/,(?=(?:(?:[^"]*"){2})*[^"]*$)/)
        .map((c) => c.replace(/^"|"$/g, "").replace(/""/g, '"').trim());
      const [kindRaw, idRaw, name, category, amountRaw, frequency, emiRaw, contribRaw, savedRaw, date] =
        cols;

      if (!KINDS.includes(kindRaw as Kind)) {
        errors.push(`Row ${i + 1}: Unknown kind "${kindRaw}".`);
        continue;
      }
      const kind = kindRaw as Kind;
      const amount = Number(amountRaw);
      if (!name || !(amount > 0)) {
        errors.push(`Row ${i + 1}: Missing valid name or positive amount.`);
        continue;
      }
      const entry: Entry = {
        id: idRaw || crypto.randomUUID(),
        name,
        category: category || "Other",
        amount,
        frequency: frequency || undefined,
        emi: emiRaw ? Number(emiRaw) : undefined,
        contribution: contribRaw ? Number(contribRaw) : undefined,
        saved: savedRaw ? Number(savedRaw) : undefined,
        date: date || undefined,
      };
      const dup = isDuplicateEntry(existingProfile[kind], entry);
      if (dup) duplicateCount += 1;
      validRecords.push({ kind, entry, isDuplicate: dup });
    }
  } else {
    errors.push("Unsupported file type. Please upload a .json or .csv file.");
  }

  return { validRecords, errors, duplicateCount };
}
