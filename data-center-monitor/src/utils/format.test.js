import {
  formatSizeKB,
  formatDateID,
  computeSnapshotDeltas,
  filterRecords,
  buildCSV,
} from "./format";

describe("formatSizeKB", () => {
  test("formats KB, MB, and GB cleanly", () => {
    expect(formatSizeKB(0)).toBe("0 KB");
    expect(formatSizeKB(53)).toBe("53 KB");
    expect(formatSizeKB(2048)).toBe("2.00 MB");
    expect(formatSizeKB(1572864)).toBe("1.50 GB");
  });
});

describe("formatDateID", () => {
  test("formats ISO YYYY-MM-DD into readable Indonesian date", () => {
    expect(formatDateID("2025-05-27")).toBe("27 Mei 2025");
    expect(formatDateID("")).toBe("-");
  });
});

describe("computeSnapshotDeltas", () => {
  test("computes delta relative to immediately preceding snapshot of same filename", () => {
    const records = [
      { id: 1, date: "2025-05-01", filename: "erp.sql", size_kb: 500 },
      { id: 2, date: "2025-05-03", filename: "erp.sql", size_kb: 350 },
      { id: 3, date: "2025-05-05", filename: "erp.sql", size_kb: 420 },
      { id: 4, date: "2025-05-02", filename: "hris.sql", size_kb: 200 },
    ];
    const map = computeSnapshotDeltas(records);
    expect(map[1]).toEqual({ prevSizeKB: null, deltaKB: null, deltaPercent: null });
    expect(map[2]).toEqual({ prevSizeKB: 500, deltaKB: -150, deltaPercent: -30 });
    expect(map[3]).toEqual({ prevSizeKB: 350, deltaKB: 70, deltaPercent: 20 });
    expect(map[4]).toEqual({ prevSizeKB: null, deltaKB: null, deltaPercent: null });
  });
});

describe("filterRecords", () => {
  const sample = [
    { id: 1, date: "2025-05-01", filename: "erp.sql", application: "erp.pindad.co.id", environment: "Production", status: "Aktif", size_kb: 500, notes: "harian" },
    { id: 2, date: "2025-05-10", filename: "erp.sql", application: "erp.pindad.co.id", environment: "Production", status: "Aktif", size_kb: 400, notes: "drop" },
    { id: 3, date: "2025-05-08", filename: "hris.sql", application: "hris.pindad.co.id", environment: "Staging", status: "Inactive", size_kb: 200, notes: "test" },
  ];

  test("composes search, environment, status, date range, and latestOnly conjunctively", () => {
    const latestProd = filterRecords(sample, {
      search: "erp",
      environment: "Production",
      status: "Aktif",
      startDate: "2025-05-01",
      endDate: "2025-05-15",
      latestOnly: true,
    });
    expect(latestProd.map((r) => r.id)).toEqual([2]);

    const dateFiltered = filterRecords(sample, {
      search: "",
      environment: "Semua",
      status: "Semua",
      startDate: "2025-05-05",
      endDate: "2025-05-09",
      latestOnly: false,
    });
    expect(dateFiltered.map((r) => r.id)).toEqual([3]);
  });

  test("does not resurface superseded snapshots when filtering environment in latestOnly mode", () => {
    const movedEnv = [
      { id: 10, date: "2025-05-01", filename: "legacy.sql", application: "app", environment: "Production", status: "Aktif", size_kb: 141, notes: "" },
      { id: 11, date: "2025-05-27", filename: "legacy.sql", application: "app", environment: "Obsolete", status: "Inactive", size_kb: 141, notes: "" },
    ];
    const prodLatest = filterRecords(movedEnv, {
      environment: "Production",
      latestOnly: true,
    });
    expect(prodLatest).toEqual([]);

    const obsLatest = filterRecords(movedEnv, {
      environment: "Obsolete",
      latestOnly: true,
    });
    expect(obsLatest.map((r) => r.id)).toEqual([11]);
  });
});

describe("buildCSV", () => {
  test("escapes commas, quotes, and newlines per RFC-4180", () => {
    const csv = buildCSV([
      {
        date: "2025-05-27",
        filename: "erp.sql",
        application: "erp.pindad.co.id",
        environment: "Production",
        status: "Aktif",
        size_kb: 500,
        notes: 'Backup, "penting"\nbaris 2',
      },
    ]);
    const lines = csv.split("\n");
    expect(lines[0]).toBe("date,filename,application,environment,status,size_kb,notes");
    expect(csv).toContain('"Backup, ""penting""\nbaris 2"');
  });
});
