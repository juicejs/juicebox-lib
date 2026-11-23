/**
 * The dashboard labels: every text of the old juicebox's dashboard dictionary, in every language it has; then the word
 * the lib's page adds for the reload button's name (`reload`), with the texts the old juicebox's other dictionaries have
 * for it. A word without a text in the admin's language shows as `@key`.
 */
export const dashboardDictionary: Record<string, Record<string, string>> = {
  "missing_parameters": {
    "en_GB": "Internal error: missing parameters",
    "de_DE": "Internal error: missing parameters",
    "hr_HR": "Internal error: missing parameters"
  },
  "assets": {
    "en_GB": "Assets",
    "de_DE": "Assets",
    "hr_HR": "Assets"
  },
  "asset_transfers": {
    "en_GB": "Asset transfers",
    "de_DE": "Asset-Transfer",
    "hr_HR": "Asset transfers"
  },
  "available": {
    "en_GB": "Available",
    "de_DE": "Verfügbar",
    "hr_HR": "Dostupno"
  },
  "buy": {
    "en_GB": "Buy",
    "de_DE": "Kaufen",
    "hr_HR": "Kupi"
  },
  "contingents": {
    "en_GB": "Contingents",
    "de_DE": "Kontingente",
    "hr_HR": "Kontingenti"
  },
  "create": {
    "en_GB": "Create",
    "de_DE": "Erstellen",
    "hr_HR": "Create"
  },
  "dashboard": {
    "en_GB": "Dashboard",
    "de_DE": "Dashboard",
    "hr_HR": "Kontrolna ploča"
  },
  "entities": {
    "en_GB": "Entities",
    "de_DE": "Entitäten",
    "hr_HR": "Kupci"
  },
  "events": {
    "en_GB": "Events",
    "de_DE": "Kunden",
    "hr_HR": "Događaji"
  },
  "manage": {
    "en_GB": "Manage",
    "de_DE": "Verwalten",
    "hr_HR": "Manage"
  },
  "modules": {
    "en_GB": "Training modules",
    "de_DE": "Trainingsmodule",
    "hr_HR": "Training modules"
  },
  "organisations": {
    "en_GB": "Organisations",
    "de_DE": "Organisationen",
    "hr_HR": "Organisations"
  },
  "people": {
    "en_GB": "People",
    "de_DE": "Personen",
    "hr_HR": "People"
  },
  "published": {
    "en_GB": "Published",
    "de_DE": "Veröffentlicht",
    "hr_HR": "Objavljeno"
  },
  "qualifications": {
    "en_GB": "Qualifications",
    "de_DE": "Qualifikationen",
    "hr_HR": "Qualifications"
  },
  "trainees": {
    "en_GB": "Trainees",
    "de_DE": "Personen",
    "hr_HR": "Trainees"
  },
  "trainings": {
    "en_GB": "Trainings",
    "de_DE": "Trainings",
    "hr_HR": "Trainings"
  },
  "expiring-qualifications": {
    "en_GB": "Expiring qualifications",
    "de_DE": "Auslaufende Qualifikationen",
    "hr_HR": ""
  },
  "unavailable-qualifications": {
    "en_GB": "Unavailable qualifications",
    "de_DE": "Nicht verfügbare Qualifikationen",
    "hr_HR": ""
  },
  "predicted-qualifications": {
    "en_GB": "Predicted qualifications",
    "de_DE": "Voraussichtliche Qualifikationen",
    "hr_HR": ""
  },
  "department-qualification-shortages": {
    "en_GB": "Department qualification shortages",
    "de_DE": "Qualifikationsdefizite der Abteilung",
    "hr_HR": ""
  },
  "qualification-scheduled-trainings": {
    "en_GB": "Qualification scheduled trainings",
    "de_DE": "Qualifizierung geplante Trainings",
    "hr_HR": ""
  },
  "reload": {
    "en_GB": "Reload"
  }
};
