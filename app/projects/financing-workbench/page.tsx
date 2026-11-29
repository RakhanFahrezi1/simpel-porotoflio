"use client";

import React, { useMemo, useState } from "react";

type DecisionStatus = "APPROVED" | "REVIEW" | "REJECTED";

interface ApplicationRecord {
  id: string;
  applicantName: string;
  segment: "Karyawan" | "Wirausaha";
  scheme: "Murabahah (Margin Tetap)" | "Anuitas";
  assetPrice: number;
  downPaymentPct: number;
  tenorMonths: number;
  annualRatePct: number;
  monthlyIncome: number;
  existingDebt: number;
  monthlyInstallment: number;
  dbrPct: number;
  status: DecisionStatus;
}

const INITIAL_RECORDS: ApplicationRecord[] = [
  {
    id: "APP-2026-01",
    applicantName: "Skenario Nasabah A (Griya Pertama)",
    segment: "Karyawan",
    scheme: "Murabahah (Margin Tetap)",
    assetPrice: 550000000,
    downPaymentPct: 15,
    tenorMonths: 180,
    annualRatePct: 8.5,
    monthlyIncome: 18000000,
    existingDebt: 1000000,
    monthlyInstallment: 5909896,
    dbrPct: 38.39,
    status: "APPROVED",
  },
  {
    id: "APP-2026-02",
    applicantName: "Skenario Nasabah B (Near Limit)",
    segment: "Wirausaha",
    scheme: "Murabahah (Margin Tetap)",
    assetPrice: 700000000,
    downPaymentPct: 10,
    tenorMonths: 120,
    annualRatePct: 9.0,
    monthlyIncome: 22000000,
    existingDebt: 1500000,
    monthlyInstallment: 9975000,
    dbrPct: 52.16,
    status: "REVIEW",
  },
  {
    id: "APP-2026-03",
    applicantName: "Skenario Nasabah C (Over DBR)",
    segment: "Karyawan",
    scheme: "Anuitas",
    assetPrice: 600000000,
    downPaymentPct: 5,
    tenorMonths: 120,
    annualRatePct: 9.5,
    monthlyIncome: 12000000,
    existingDebt: 2000000,
    monthlyInstallment: 7375664,
    dbrPct: 78.13,
    status: "REJECTED",
  },
];

const formatIDR = (value: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);

export default function CreditDecisionWorkbench() {
  const [activeTab, setActiveTab] = useState<"workbench" | "brd">("workbench");

  // Simulator State
  const [applicantName, setApplicantName] = useState("Simulasi Nasabah Baru");
  const [segment, setSegment] = useState<"Karyawan" | "Wirausaha">("Karyawan");
  const [scheme, setScheme] = useState<"Murabahah (Margin Tetap)" | "Anuitas">(
    "Murabahah (Margin Tetap)"
  );
  const [assetPrice, setAssetPrice] = useState<number>(500000000);
  const [downPaymentPct, setDownPaymentPct] = useState<number>(15);
  const [tenorMonths, setTenorMonths] = useState<number>(180);
  const [annualRatePct, setAnnualRatePct] = useState<number>(8.5);
  const [monthlyIncome, setMonthlyIncome] = useState<number>(16000000);
  const [existingDebt, setExistingDebt] = useState<number>(1000000);

  // Portfolio & Filter State
  const [records, setRecords] = useState<ApplicationRecord[]>(INITIAL_RECORDS);
  const [statusFilter, setStatusFilter] = useState<"ALL" | DecisionStatus>("ALL");
  const [activeBrdStep, setActiveBrdStep] = useState<number>(0);

  // Perhitungan Pembiayaan & Rule Engine
  const simulation = useMemo(() => {
    const downPaymentAmount = (assetPrice * downPaymentPct) / 100;
    const principal = Math.max(assetPrice - downPaymentAmount, 0);
    const years = tenorMonths / 12;

    let monthlyInstallment = 0;
    let totalPayment = 0;

    if (scheme === "Murabahah (Margin Tetap)") {
      const totalMargin = principal * (annualRatePct / 100) * years;
      totalPayment = principal + totalMargin;
      monthlyInstallment = tenorMonths > 0 ? totalPayment / tenorMonths : 0;
    } else {
      const monthlyRate = annualRatePct / 100 / 12;
      if (monthlyRate === 0) {
        monthlyInstallment = principal / tenorMonths;
      } else {
        const factor = Math.pow(1 + monthlyRate, tenorMonths);
        monthlyInstallment = (principal * monthlyRate * factor) / (factor - 1);
      }
      totalPayment = monthlyInstallment * tenorMonths;
    }

    const totalMarginOrInterest = Math.max(totalPayment - principal, 0);
    const totalMonthlyObligation = monthlyInstallment + existingDebt;
    const dbrPct =
      monthlyIncome > 0 ? (totalMonthlyObligation / monthlyIncome) * 100 : 100;

    // Business Rules Evaluation
    const ruleMinDp = downPaymentPct >= 10;
    const ruleMaxDbr = dbrPct <= 40;
    const ruleReviewDbr = dbrPct > 40 && dbrPct <= 55;
    const ruleMaxTenor =
      segment === "Karyawan" ? tenorMonths <= 240 : tenorMonths <= 180;

    let status: DecisionStatus = "APPROVED";
    let decisionReason =
      "Memenuhi seluruh ketentuan DP minimum, batas tenor segmen, dan DBR ≤ 40%.";

    if (!ruleMinDp || !ruleMaxTenor || dbrPct > 55) {
      status = "REJECTED";
      decisionReason = !ruleMinDp
        ? "Uang muka (DP) di bawah batas minimum kebijakan 10%."
        : !ruleMaxTenor
        ? `Tenor melebihi batas segmen ${segment} (${
            segment === "Karyawan" ? "maks. 240 bln" : "maks. 180 bln"
          }).`
        : "Rasio kewajiban bulanan (DBR) melampaui ambang batas risiko 55%.";
    } else if (ruleReviewDbr) {
      status = "REVIEW";
      decisionReason =
        "DBR berada pada rentang 40,1% – 55%; memerlukan verifikasi penghasilan tambahan / komite kredit.";
    }

    return {
      downPaymentAmount,
      principal,
      monthlyInstallment,
      totalPayment,
      totalMarginOrInterest,
      dbrPct,
      ruleMinDp,
      ruleMaxDbr,
      ruleMaxTenor,
      status,
      decisionReason,
    };
  }, [
    assetPrice,
    downPaymentPct,
    tenorMonths,
    annualRatePct,
    monthlyIncome,
    existingDebt,
    scheme,
    segment,
  ]);

  const filteredRecords = useMemo(() => {
    if (statusFilter === "ALL") return records;
    return records.filter((item) => item.status === statusFilter);
  }, [records, statusFilter]);

  const portfolioSummary = useMemo(() => {
    const totalCount = records.length;
    const approvedCount = records.filter((r) => r.status === "APPROVED").length;
    const totalFinancing = records.reduce(
      (acc, r) => acc + r.assetPrice * (1 - r.downPaymentPct / 100),
      0
    );
    const avgDbr =
      totalCount > 0
        ? records.reduce((acc, r) => acc + r.dbrPct, 0) / totalCount
        : 0;

    return {
      totalCount,
      approvedRate: totalCount > 0 ? (approvedCount / totalCount) * 100 : 0,
      totalFinancing,
      avgDbr,
    };
  }, [records]);

  const handleSaveSimulation = () => {
    const nextNumber = String(records.length + 1).padStart(2, "0");
    const newItem: ApplicationRecord = {
      id: `APP-2026-${nextNumber}`,
      applicantName: applicantName.trim() || `Simulasi Nasabah #${nextNumber}`,
      segment,
      scheme,
      assetPrice,
      downPaymentPct,
      tenorMonths,
      annualRatePct,
      monthlyIncome,
      existingDebt,
      monthlyInstallment: Math.round(simulation.monthlyInstallment),
      dbrPct: Number(simulation.dbrPct.toFixed(2)),
      status: simulation.status,
    };
    setRecords((prev) => [newItem, ...prev]);
  };

  const applyPreset = (type: "ideal" | "review" | "reject") => {
    if (type === "ideal") {
      setApplicantName("Preset: Karyawan Griya Pertama");
      setSegment("Karyawan");
      setScheme("Murabahah (Margin Tetap)");
      setAssetPrice(500000000);
      setDownPaymentPct(15);
      setTenorMonths(180);
      setAnnualRatePct(8.5);
      setMonthlyIncome(18000000);
      setExistingDebt(500000);
    } else if (type === "review") {
      setApplicantName("Preset: Wirausaha Near-Limit");
      setSegment("Wirausaha");
      setScheme("Murabahah (Margin Tetap)");
      setAssetPrice(650000000);
      setDownPaymentPct(12);
      setTenorMonths(144);
      setAnnualRatePct(9.0);
      setMonthlyIncome(19000000);
      setExistingDebt(1200000);
    } else {
      setApplicantName("Preset: High DBR & Low DP");
      setSegment("Karyawan");
      setScheme("Anuitas");
      setAssetPrice(600000000);
      setDownPaymentPct(5);
      setTenorMonths(120);
      setAnnualRatePct(9.5);
      setMonthlyIncome(11000000);
      setExistingDebt(2000000);
    }
  };

  const generatedSqlQuery = `SELECT
  application_id,
  applicant_name,
  segment,
  scheme,
  ROUND(asset_price * (1 - down_payment_pct / 100.0), 0) AS principal_amount,
  ROUND(((monthly_installment + existing_debt) / monthly_income) * 100, 2) AS dbr_pct,
  CASE
    WHEN down_payment_pct < 10 OR ((monthly_installment + existing_debt) / monthly_income) * 100 > 55 THEN 'REJECTED'
    WHEN ((monthly_installment + existing_debt) / monthly_income) * 100 > 40 THEN 'REVIEW'
    ELSE 'APPROVED'
  END AS decision_status
FROM financing_applications${
    statusFilter !== "ALL" ? `\nWHERE decision_status = '${statusFilter}'` : ""
  }
ORDER BY created_at DESC;`;

  const brdSteps = [
    {
      step: "01. Inisiasi & Simulasi",
      owner: "Nasabah / Mobile Banking",
      detail:
        "Nasabah memilih skema pembiayaan (Murabahah / Anuitas), mengisi harga aset, DP, tenor, dan penghasilan untuk melihat estimasi angsuran secara transparan.",
    },
    {
      step: "02. Validasi Rule Engine",
      owner: "Core Business Logic",
      detail:
        "Sistem mengecek aturan bisnis secara otomatis: DP minimum 10%, batas tenor per segmen, dan rasio kewajiban bulanan (DBR ≤ 40% Approved; 40,1–55% Review).",
    },
    {
      step: "03. Pencatatan Database SQL",
      owner: "Divisi IT & Data Governance",
      detail:
        "Setiap pengajuan tersimpan ke tabel financing_applications lengkap dengan timestamp, parameter akad, nilai DBR, dan status keputusan untuk audit.",
    },
    {
      step: "04. Monitoring & KPI Reporting",
      owner: "Product Development Support",
      detail:
        "Tim produk memantau rasio persetujuan (Approval Rate), rata-rata DBR, serta bottleneck proses verifikasi melalui dashboard laporan berkala.",
    },
  ];

  return (
    <section className="w-full max-w-6xl mx-auto p-6 space-y-8 text-slate-100 bg-slate-950 rounded-2xl border border-slate-800 shadow-2xl">
      {/* Header & Mode Switcher */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-800 pb-6">
        <div>
          <span className="inline-block text-xs font-semibold uppercase tracking-wider px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 mb-2">
            Product Development & Credit Analytics Workbench
          </span>
          <h2 className="text-2xl md:text-3xl font-bold text-white">
            Simulasi Kelayakan Pembiayaan, SQL Ledger & BRD Blueprint
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Studi kasus evaluasi aturan bisnis pembiayaan, pencatatan kueri SQL terstruktur, dan spesifikasi dokumen BRD untuk pengembangan produk.
          </p>
        </div>

        <div className="flex bg-slate-900 p-1 rounded-xl border border-slate-800 self-start">
          <button
            onClick={() => setActiveTab("workbench")}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
              activeTab === "workbench"
                ? "bg-emerald-500 text-slate-950 font-semibold"
                : "text-slate-300 hover:text-white"
            }`}
          >
            Decision Simulator & SQL
          </button>
          <button
            onClick={() => setActiveTab("brd")}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
              activeTab === "brd"
                ? "bg-emerald-500 text-slate-950 font-semibold"
                : "text-slate-300 hover:text-white"
            }`}
          >
            Dokumen BRD & Alur Produk
          </button>
        </div>
      </div>

      {activeTab === "workbench" ? (
        <>
          {/* Split-Screen Simulator */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left Panel: Parameter Input */}
            <div className="lg:col-span-7 bg-slate-900/80 border border-slate-800 rounded-xl p-5 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-white">
                  1. Parameter Pengajuan & Skenario Uji
                </h3>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => applyPreset("ideal")}
                    className="text-xs px-2.5 py-1 rounded-md bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25"
                  >
                    Preset Layak
                  </button>
                  <button
                    onClick={() => applyPreset("review")}
                    className="text-xs px-2.5 py-1 rounded-md bg-amber-500/15 text-amber-300 border border-amber-500/30 hover:bg-amber-500/25"
                  >
                    Preset Review
                  </button>
                  <button
                    onClick={() => applyPreset("reject")}
                    className="text-xs px-2.5 py-1 rounded-md bg-rose-500/15 text-rose-300 border border-rose-500/30 hover:bg-rose-500/25"
                  >
                    Preset Ditolak
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-1">
                  <label className="block text-xs text-slate-400 mb-1">
                    Label Skenario
                  </label>
                  <input
                    type="text"
                    value={applicantName}
                    onChange={(e) => setApplicantName(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg bg-slate-950 border border-slate-700 text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">
                    Segmen Nasabah
                  </label>
                  <select
                    value={segment}
                    onChange={(e) =>
                      setSegment(e.target.value as "Karyawan" | "Wirausaha")
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg bg-slate-950 border border-slate-700 text-white"
                  >
                    <option value="Karyawan">Karyawan</option>
                    <option value="Wirausaha">Wirausaha</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">
                    Skema Perhitungan
                  </label>
                  <select
                    value={scheme}
                    onChange={(e) =>
                      setScheme(
                        e.target.value as "Murabahah (Margin Tetap)" | "Anuitas"
                      )
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg bg-slate-950 border border-slate-700 text-white"
                  >
                    <option value="Murabahah (Margin Tetap)">
                      Murabahah (Margin Tetap)
                    </option>
                    <option value="Anuitas">Anuitas</option>
                  </select>
                </div>
              </div>

              {/* Sliders */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-400">Harga Aset / Plafon</span>
                    <span className="font-semibold text-white">
                      {formatIDR(assetPrice)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={100000000}
                    max={1500000000}
                    step={25000000}
                    value={assetPrice}
                    onChange={(e) => setAssetPrice(Number(e.target.value))}
                    className="w-full accent-emerald-400"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-400">Uang Muka (DP)</span>
                    <span className="font-semibold text-white">
                      {downPaymentPct}% ({formatIDR(simulation.downPaymentAmount)})
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={50}
                    step={5}
                    value={downPaymentPct}
                    onChange={(e) => setDownPaymentPct(Number(e.target.value))}
                    className="w-full accent-emerald-400"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-400">Tenor Pembiayaan</span>
                    <span className="font-semibold text-white">
                      {tenorMonths} Bulan ({(tenorMonths / 12).toFixed(1)} Thn)
                    </span>
                  </div>
                  <input
                    type="range"
                    min={12}
                    max={240}
                    step={12}
                    value={tenorMonths}
                    onChange={(e) => setTenorMonths(Number(e.target.value))}
                    className="w-full accent-emerald-400"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-400">Margin / Bunga Tahunan</span>
                    <span className="font-semibold text-white">
                      {annualRatePct.toFixed(1)}% / tahun
                    </span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={15}
                    step={0.5}
                    value={annualRatePct}
                    onChange={(e) => setAnnualRatePct(Number(e.target.value))}
                    className="w-full accent-emerald-400"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-400">Penghasilan Bersih / Bln</span>
                    <span className="font-semibold text-white">
                      {formatIDR(monthlyIncome)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={5000000}
                    max={50000000}
                    step={1000000}
                    value={monthlyIncome}
                    onChange={(e) => setMonthlyIncome(Number(e.target.value))}
                    className="w-full accent-emerald-400"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-400">Cicilan Eksisting / Bln</span>
                    <span className="font-semibold text-white">
                      {formatIDR(existingDebt)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={15000000}
                    step={500000}
                    value={existingDebt}
                    onChange={(e) => setExistingDebt(Number(e.target.value))}
                    className="w-full accent-emerald-400"
                  />
                </div>
              </div>
            </div>

            {/* Right Panel: Live Decision & Rule Engine */}
            <div className="lg:col-span-5 bg-slate-900/80 border border-slate-800 rounded-xl p-5 flex flex-col justify-between space-y-5">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-semibold text-white">
                    2. Output Evaluasi Aturan Bisnis
                  </h3>
                  <span
                    className={`text-xs font-bold px-3 py-1 rounded-full border ${
                      simulation.status === "APPROVED"
                        ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                        : simulation.status === "REVIEW"
                        ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                        : "bg-rose-500/20 text-rose-300 border-rose-500/40"
                    }`}
                  >
                    {simulation.status}
                  </span>
                </div>

                <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
                  <div className="flex justify-between items-baseline">
                    <span className="text-xs text-slate-400">
                      Estimasi Angsuran / Bulan
                    </span>
                    <span className="text-xl font-bold text-emerald-400">
                      {formatIDR(simulation.monthlyInstallment)}
                    </span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-400">Pokok Pembiayaan</span>
                    <span className="text-slate-200">
                      {formatIDR(simulation.principal)}
                    </span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-400">Total Margin / Bunga</span>
                    <span className="text-slate-200">
                      {formatIDR(simulation.totalMarginOrInterest)}
                    </span>
                  </div>

                  {/* DBR Progress Bar */}
                  <div className="pt-2 border-t border-slate-800">
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-400">
                        Debt Burden Ratio (DBR)
                      </span>
                      <span className="font-semibold text-white">
                        {simulation.dbrPct.toFixed(2)}% (Batas Ideal ≤ 40%)
                      </span>
                    </div>
                    <div className="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all ${
                          simulation.dbrPct <= 40
                            ? "bg-emerald-400"
                            : simulation.dbrPct <= 55
                            ? "bg-amber-400"
                            : "bg-rose-500"
                        }`}
                        style={{ width: `${Math.min(simulation.dbrPct, 100)}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Rule Checklist */}
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-950/70 border border-slate-800">
                    <span>Rule 1: Uang Muka (DP) ≥ 10%</span>
                    <span
                      className={
                        simulation.ruleMinDp
                          ? "text-emerald-400 font-semibold"
                          : "text-rose-400 font-semibold"
                      }
                    >
                      {simulation.ruleMinDp ? "PASS" : "FAIL"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-950/70 border border-slate-800">
                    <span>Rule 2: DBR ≤ 40% (Review s.d. 55%)</span>
                    <span
                      className={
                        simulation.ruleMaxDbr
                          ? "text-emerald-400 font-semibold"
                          : simulation.dbrPct <= 55
                          ? "text-amber-400 font-semibold"
                          : "text-rose-400 font-semibold"
                      }
                    >
                      {simulation.ruleMaxDbr
                        ? "PASS"
                        : simulation.dbrPct <= 55
                        ? "REVIEW"
                        : "FAIL"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-950/70 border border-slate-800">
                    <span>Rule 3: Kesesuaian Tenor Segmen</span>
                    <span
                      className={
                        simulation.ruleMaxTenor
                          ? "text-emerald-400 font-semibold"
                          : "text-rose-400 font-semibold"
                      }
                    >
                      {simulation.ruleMaxTenor ? "PASS" : "FAIL"}
                    </span>
                  </div>
                </div>

                <p className="text-xs text-slate-300 bg-slate-950/60 p-3 rounded-lg border border-slate-800">
                  <strong className="text-white">Catatan Keputusan:</strong>{" "}
                  {simulation.decisionReason}
                </p>
              </div>

              <button
                onClick={handleSaveSimulation}
                className="w-full py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm transition cursor-pointer"
              >
                + Simpan Skenario ke Tabel SQL Portofolio
              </button>
            </div>
          </div>

          {/* Bottom Section: Live SQL Query Inspector & Portfolio Table */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Live SQL Query Box */}
            <div className="lg:col-span-5 bg-slate-900/80 border border-slate-800 rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white">
                  3. Live SQL Query & Rule Logic
                </h3>
                <span className="text-[11px] text-emerald-300 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                  PostgreSQL / SQLite
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Kueri di bawah ini mencerminkan logika evaluasi DBR dan filter status yang sedang aktif pada tabel portofolio:
              </p>
              <pre className="text-xs leading-relaxed p-3.5 rounded-lg bg-slate-950 border border-slate-800 text-emerald-300 overflow-x-auto font-mono">
                {generatedSqlQuery}
              </pre>
            </div>

            {/* Portfolio Ledger Table */}
            <div className="lg:col-span-7 bg-slate-900/80 border border-slate-800 rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    4. Monitoring Portofolio Pengajuan ({filteredRecords.length}{" "}
                    Data)
                  </h3>
                  <p className="text-xs text-slate-400">
                    Total Plafon: {formatIDR(portfolioSummary.totalFinancing)} •
                    Approval Rate: {portfolioSummary.approvedRate.toFixed(0)}% •
                    Rata-rata DBR: {portfolioSummary.avgDbr.toFixed(1)}%
                  </p>
                </div>

                <div className="flex gap-1.5">
                  {(["ALL", "APPROVED", "REVIEW", "REJECTED"] as const).map(
                    (st) => (
                      <button
                        key={st}
                        onClick={() => setStatusFilter(st)}
                        className={`text-xs px-2.5 py-1 rounded-md border transition ${
                          statusFilter === st
                            ? "bg-emerald-500 text-slate-950 border-emerald-400 font-semibold"
                            : "bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700"
                        }`}
                      >
                        {st}
                      </button>
                    )
                  )}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="py-2 pr-3">ID & Skenario</th>
                      <th className="py-2 px-2">Skema</th>
                      <th className="py-2 px-2">Angsuran/Bln</th>
                      <th className="py-2 px-2">DBR</th>
                      <th className="py-2 pl-2 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {filteredRecords.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-950/60">
                        <td className="py-2.5 pr-3">
                          <div className="font-medium text-white">
                            {item.applicantName}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {item.id} • {item.segment} • DP {item.downPaymentPct}%
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-slate-300">
                          {item.scheme}
                        </td>
                        <td className="py-2.5 px-2 font-medium text-slate-200">
                          {formatIDR(item.monthlyInstallment)}
                        </td>
                        <td className="py-2.5 px-2 text-slate-200">
                          {item.dbrPct}%
                        </td>
                        <td className="py-2.5 pl-2 text-right">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                              item.status === "APPROVED"
                                ? "bg-emerald-500/20 text-emerald-300"
                                : item.status === "REVIEW"
                                ? "bg-amber-500/20 text-amber-300"
                                : "bg-rose-500/20 text-rose-300"
                            }`}
                          >
                            {item.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      ) : (
        /* Interactive BRD Tab */
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800">
              <div className="text-xs text-emerald-400 font-semibold uppercase mb-1">
                Tujuan Bisnis (BRD Objective)
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Mempercepat pra-skrining kelayakan pembiayaan digital sebelum berkas diteruskan ke tim analis cabang, sekaligus memastikan transparansi margin/angsuran sejak awal.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800">
              <div className="text-xs text-emerald-400 font-semibold uppercase mb-1">
                Ruang Lingkup (Scope)
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                In-Scope: Kalkulator simulasi Murabahah/Anuitas, validasi otomatis DP & DBR, logging data SQL, serta dashboard monitoring KPI produk. Out-of-Scope: Survei agunan lapangan & akad notaris.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800">
              <div className="text-xs text-emerald-400 font-semibold uppercase mb-1">
                KPI Monitoring Produk
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                1) Simulation-to-Submit Conversion Rate, 2) First-Pass Approval Rate (DBR ≤ 40%), 3) Turnaround Time (TAT) verifikasi dokumen, dan 4) Rasio DBR rata-rata portofolio.
              </p>
            </div>
          </div>

          {/* Interactive Process Stepper */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 space-y-4">
            <h3 className="text-sm font-semibold text-white">
              Alur Proses Bisnis End-to-End (Klik Tahapan untuk Detail Spesifikasi IT)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              {brdSteps.map((item, idx) => (
                <button
                  key={item.step}
                  onClick={() => setActiveBrdStep(idx)}
                  className={`text-left p-3.5 rounded-xl border transition ${
                    activeBrdStep === idx
                      ? "bg-emerald-500/15 border-emerald-400 text-white"
                      : "bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200"
                  }`}
                >
                  <div className="text-xs font-bold text-emerald-400">
                    {item.step}
                  </div>
                  <div className="text-[11px] mt-1">{item.owner}</div>
                </button>
              ))}
            </div>
            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 leading-relaxed">
              <span className="font-semibold text-emerald-300">
                Spesifikasi Tahap {brdSteps[activeBrdStep].step}:{" "}
              </span>
              {brdSteps[activeBrdStep].detail}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}