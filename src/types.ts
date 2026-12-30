// CSV cells are always text. XLSX cells can also be numbers, including dates.
export type Cell = string | number | undefined;

export interface SheetRow {
  __rowNum__: number; // added by the xlsx package, starts at 0
  agent: Cell;
  userType: Cell;
  policy_number: Cell;
  company_name: Cell;
  category_name: Cell;
  policy_start_date: Cell;
  policy_end_date: Cell;
  account_name: Cell;
  email: Cell;
  gender: Cell;
  firstname: Cell;
  phone: Cell;
  address: Cell;
  state: Cell;
  zip: Cell;
  dob: Cell;
}

export interface SkippedRow {
  row: number;
  reason: string;
}

export interface ImportResult {
  totalRows: number;
  imported: number;
  skipped: SkippedRow[];
}
