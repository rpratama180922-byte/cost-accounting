# COST INTELLIGENCE OS

## Product Requirements Document (PRD), Product Blueprint, Technical & Implementation Reference

**Versi dokumen:** 1.0\
**Tanggal:** 30 November 2026\
**Status:** Baseline blueprint untuk discovery, desain, engineering, QA,
security review, dan deployment\
**Bahasa:** Indonesia profesional; istilah teknis dipertahankan bila
lebih presisi\
**Produk:** Enterprise Cost Intelligence & Management Accounting
Platform

------------------------------------------------------------------------

# 1. Ringkasan Eksekutif

Cost Intelligence OS adalah platform manajemen biaya, akuntansi biaya,
financial planning, business intelligence, dan decision support yang
membantu organisasi memahami bagaimana pendapatan dihasilkan, biaya
terbentuk, sumber inefisiensi muncul, serta bagaimana keputusan
operasional dan perubahan eksternal memengaruhi profitabilitas dan arus
kas.

Produk dirancang untuk **dua kelompok pengguna (both)**: organisasi
skala SME/growing business dan organisasi enterprise. Sistem mendukung
**seluruh industri** melalui industry template yang dapat dikonfigurasi,
menggunakan kedalaman **cost accounting**, mengintegrasikan **AI**,
menerima data melalui **input manual dan API**, beroperasi dengan pola
**offline hybrid**, mendukung **IDR dan multi-currency**, serta memiliki
cakupan **enterprise** dalam tata kelola, keamanan, audit, dan
skalabilitas.

Cost Intelligence OS bukan sekadar dashboard laba rugi. Produk ini
merupakan rangkaian sistem yang menghubungkan:

1.  **Source of Truth** --- master data, transaksi, sumber data
    eksternal, dan jejak audit.
2.  **Calculation & Intelligence** --- normalisasi, klasifikasi,
    costing, alokasi, rekonsiliasi, KPI, budget, forecast, scenario, dan
    analisis.
3.  **Management Decision** --- insight, rekomendasi, approval, action
    tracking, dan evaluasi dampak.

Sistem harus memastikan bahwa setiap angka dapat ditelusuri ke
sumbernya, setiap formula memiliki versi, setiap proses kalkulasi dapat
direproduksi, dan setiap insight AI memiliki evidence yang dapat
diperiksa.

## 1.1 Keputusan Produk yang Menjadi Baseline

  Dimensi               Keputusan
  --------------------- -------------------------------------------------
  Target pengguna       Both: SME/growing business dan enterprise
  Kedalaman akuntansi   Cost accounting / management accounting
  Cakupan industri      All industries melalui template dan konfigurasi
  AI                    Integrated AI analyst
  Sumber data           Manual input, file import, dan API
  Mode operasi          Hybrid online-offline
  Mata uang             IDR sebagai default, multi-currency
  Cakupan sistem        Enterprise-ready
  Database utama        Supabase PostgreSQL
  Authentication        Supabase Auth
  Backend service       Supabase Edge Functions / server-side services
  Frontend              React + TypeScript + Vite PWA
  Hosting frontend      Vercel atau hosting setara
  Offline store         IndexedDB
  Integrasi AI          Provider-agnostic melalui server-side adapter

## 1.2 Prinsip yang Tidak Boleh Dilanggar

-   Angka aktual keuangan tidak boleh diubah oleh AI.
-   AI tidak boleh mem-posting transaksi, mengubah periode, menyetujui
    jurnal, atau mengubah forecast resmi tanpa workflow approval.
-   Semua angka turunan harus memiliki formula, versi formula, input
    snapshot, waktu kalkulasi, dan status validasi.
-   Semua data bisnis harus terisolasi per organisasi/tenant.
-   Tidak boleh menggunakan floating-point JavaScript untuk perhitungan
    keuangan yang membutuhkan presisi.
-   Tidak boleh menggunakan Last Write Wins untuk transaksi keuangan
    yang sudah diposting atau disetujui.
-   Data offline harus disinkronkan secara idempotent dan divalidasi
    ulang di server.
-   Multi-currency harus mempertahankan mata uang transaksi, mata uang
    fungsional, dan mata uang pelaporan.
-   Dashboard harus dapat melakukan drill-down dari KPI ke transaksi
    sumber.
-   Setiap alokasi biaya harus dapat direkonsiliasi terhadap cost pool
    asal.
-   AI harus membedakan fakta, hasil kalkulasi, hipotesis, proyeksi, dan
    rekomendasi.

------------------------------------------------------------------------

# 2. Visi Produk, Sasaran, dan Batasan

## 2.1 Visi

Menjadi sistem intelijen biaya dan keuangan manajemen yang mengubah data
operasional menjadi pemahaman profitabilitas, efisiensi, risiko, dan
keputusan bisnis yang dapat ditindaklanjuti.

## 2.2 Sasaran Bisnis

1.  Menyediakan satu sumber data biaya dan kinerja yang konsisten.
2.  Mengetahui profitabilitas per produk, layanan, pelanggan, proyek,
    cabang, departemen, kanal, dan unit bisnis.
3.  Mengidentifikasi cost driver dan penyebab perubahan biaya.
4.  Mengendalikan budget, actual, forecast, dan variance.
5.  Meningkatkan akurasi unit economics dan cost allocation.
6.  Menghubungkan faktor makroekonomi dan berita industri dengan
    eksposur biaya organisasi.
7.  Mengurangi ketergantungan pada spreadsheet manual yang tidak
    memiliki kontrol versi dan audit.
8.  Mempercepat proses management review dan pengambilan keputusan.
9.  Menyediakan AI analyst yang grounded pada data terverifikasi.
10. Mendukung pertumbuhan dari satu entitas menjadi multi-entity
    enterprise.

## 2.3 Sasaran Pengguna

### SME dan Growing Business

-   Owner/founder
-   Finance manager
-   Accounting staff
-   Operations manager
-   Business analyst
-   Branch manager

Kebutuhan utama: implementasi sederhana, input manual, template siap
pakai, laporan ringkas, unit economics, dan rekomendasi praktis.

### Enterprise

-   CFO / Finance Director
-   Financial Controller
-   FP&A Manager
-   Cost Accounting Manager
-   Business Unit Head
-   Plant/Operations Manager
-   Procurement Manager
-   Internal Audit
-   IT Administrator
-   Data/API Administrator

Kebutuhan utama: multi-entity, segregation of duties, approval, audit
trail, formula governance, data integration, period lock, security, dan
reporting konsolidasi.

## 2.4 Batasan Produk

Baseline produk berfokus pada **cost accounting dan management
accounting**. Sistem menyediakan integrasi ke General Ledger (GL), ERP,
POS, payroll, inventory, procurement, dan sistem lain. Sistem tidak
otomatis dianggap sebagai pengganti penuh statutory accounting, tax
filing, payroll engine, ERP, atau sistem konsolidasi laporan keuangan
sesuai standar akuntansi. Bila fungsi tersebut dibutuhkan, harus menjadi
modul/produk lanjutan dengan spesifikasi dan kontrol tersendiri.

## 2.5 Definisi Keberhasilan

-   Pengguna dapat mengimpor atau memasukkan transaksi dan melihat
    status validasi.
-   Transaksi dapat diklasifikasikan ke akun, cost center, produk,
    proyek, dan dimensi relevan.
-   Costing dan allocation menghasilkan angka yang dapat direkonsiliasi.
-   Laporan aktual, budget, forecast, dan variance menggunakan definisi
    yang konsisten.
-   Offline input dapat disinkronkan tanpa duplikasi.
-   AI dapat menjelaskan perubahan kinerja dengan menyebut data
    pendukung.
-   Tenant tidak dapat mengakses data tenant lain.
-   Semua perubahan penting tercatat di audit log.
-   Sistem dapat dipantau, dicadangkan, dipulihkan, dan di-deploy secara
    terkontrol.

------------------------------------------------------------------------

# 3. Ruang Lingkup Produk

## 3.1 Modul Utama

1.  Organization & Tenant Management
2.  User, Role & Permission Management
3.  Master Data Management
4.  Data Ingestion: Manual, CSV/XLSX, API
5.  Transaction Management
6.  Chart of Accounts Mapping
7.  Cost Center & Profit Center
8.  Cost Classification
9.  Cost Accounting Engine
10. Cost Pool & Allocation
11. Product / Service Costing
12. Unit Economics
13. Management P&L
14. Cash Flow & Working Capital Metrics
15. Budget Management
16. Forecast & Rolling Forecast
17. Variance Analysis
18. Scenario Simulation
19. Industry Templates
20. KPI & Scorecards
21. External Economic & Industry Intelligence
22. AI Analyst
23. Reports & Exports
24. Approval & Workflow
25. Audit & Governance
26. Offline Workspace & Sync
27. Integration & API Management
28. Administration & Monitoring

## 3.2 Di Luar Ruang Lingkup Baseline

-   Full statutory general ledger dan automatic statutory filing.
-   Tax return submission langsung ke otoritas pajak.
-   Payroll calculation lengkap.
-   Full inventory warehouse management.
-   Full procurement tender management.
-   Automatic bank payment execution.
-   Autonomous AI financial posting.
-   High-frequency trading atau real-time market execution.

Modul di luar ruang lingkup dapat diintegrasikan melalui API atau
dikembangkan sebagai fase terpisah.

------------------------------------------------------------------------

# 4. User Personas, Roles, dan Access Model

## 4.1 Role Baseline

  -----------------------------------------------------------------------
  Role                    Tanggung jawab          Akses umum
  ----------------------- ----------------------- -----------------------
  Platform Super Admin    Operasional platform    Tenant administration
                                                  sesuai kebijakan

  Organization Owner      Pemilik organisasi      Konfigurasi organisasi
                                                  dan akses luas

  Organization Admin      Administrasi tenant     User, master data,
                                                  konfigurasi

  CFO / Finance Director  Pengawasan keuangan     Seluruh laporan,
                                                  approval tertentu

  Finance Manager         Pengelolaan keuangan    Transaksi, laporan,
                                                  budget, forecast

  Cost Accountant         Costing dan alokasi     Cost pool, driver,
                                                  allocation,
                                                  reconciliation

  FP&A Analyst            Planning dan analysis   Budget, forecast,
                                                  scenario, variance

  Department Manager      Kinerja departemen      Data departemen dan
                                                  approval sesuai
                                                  kewenangan

  Operations Manager      Operasional dan cost    Data operasional, cost,
                          driver                  KPI

  Data/API Manager        Integrasi data          API credential,
                                                  mapping, ingestion

  Internal Auditor        Pemeriksaan             Read-only, audit trail,
                                                  evidence

  Viewer                  Konsumsi laporan        Read-only sesuai scope
  -----------------------------------------------------------------------

## 4.2 Permission Matrix

Permission harus granular, bukan hanya berbasis nama role.

Aksi standar: - `view` - `create` - `update` - `delete_draft` -
`submit` - `approve` - `reject` - `post` - `void` - `export` -
`manage` - `admin`

Resource standar: - transactions - budgets - forecasts - cost_pools -
allocations - formulas - reports - integrations - users -
organization_settings - audit_logs

## 4.3 Segregation of Duties

-   Pembuat transaksi tidak otomatis menjadi approver transaksi yang
    sama jika kebijakan organisasi melarangnya.
-   User yang mengubah formula produksi tidak boleh menghapus audit
    trail formula.
-   Periode yang sudah dikunci hanya dapat dibuka oleh role berwenang
    dan harus menghasilkan audit event.
-   API credential tidak boleh dapat dibaca kembali dalam bentuk
    plaintext setelah disimpan.
-   Auditor memperoleh akses baca dan ekspor sesuai kebijakan, tanpa hak
    mengubah data sumber.

------------------------------------------------------------------------

# 5. Functional Requirements

Prioritas: **P0** wajib untuk MVP; **P1** penting untuk enterprise
release; **P2** pengembangan lanjutan.

## 5.1 Organization & Tenant Management

-   FR-ORG-001 (P0): Sistem dapat membuat organisasi/tenant.
-   FR-ORG-002 (P0): Setiap record bisnis memiliki `organization_id`.
-   FR-ORG-003 (P0): User dapat menjadi anggota lebih dari satu
    organisasi.
-   FR-ORG-004 (P1): Organisasi dapat memiliki beberapa legal entity,
    branch, site, dan business unit.
-   FR-ORG-005 (P1): Organisasi dapat mengatur base currency, functional
    currency, reporting currency, timezone, fiscal year, dan accounting
    period.
-   FR-ORG-006 (P1): Organisasi dapat mengatur kebijakan approval,
    materiality threshold, dan period lock.
-   FR-ORG-007 (P1): Organisasi dapat mengaktifkan industry template.

## 5.2 User & Access Management

-   FR-IAM-001 (P0): Login, logout, reset password, dan session
    management.
-   FR-IAM-002 (P0): Role-based access control.
-   FR-IAM-003 (P0): Row Level Security (RLS) pada tabel tenant.
-   FR-IAM-004 (P1): MFA untuk role privileged.
-   FR-IAM-005 (P1): Custom role dan permission.
-   FR-IAM-006 (P1): User deactivation dan session revocation.
-   FR-IAM-007 (P1): Audit perubahan role dan permission.

## 5.3 Master Data

Master data minimum: - Organization / legal entity - Branch / site -
Department - Business unit - Cost center - Profit center - Chart of
accounts (COA) - Account category - Product / service - Product
category - Customer - Vendor / supplier - Employee / labor category -
Project / contract - Activity - Cost driver - Machine / asset -
Warehouse / location - Currency - Exchange rate - Tax category (untuk
klasifikasi, bukan filing otomatis) - Industry template - Unit of
measure

Requirement: - FR-MDM-001 (P0): CRUD master data dengan validasi. -
FR-MDM-002 (P0): Kode master unik dalam scope organisasi yang relevan. -
FR-MDM-003 (P0): Status active/inactive; data historis tetap dapat
dibaca. - FR-MDM-004 (P1): Import dan export master data. - FR-MDM-005
(P1): Effective date untuk perubahan yang berdampak pada costing. -
FR-MDM-006 (P1): Mapping master data eksternal ke master internal.

## 5.4 Data Ingestion

Channel: 1. Manual form. 2. CSV. 3. XLSX. 4. REST API. 5. Webhook. 6.
Scheduled API pull. 7. Connector eksternal di fase berikutnya.

Requirement: - FR-ING-001 (P0): Input manual transaksi. - FR-ING-002
(P0): Upload CSV/XLSX dan preview sebelum commit. - FR-ING-003 (P0):
Validasi kolom wajib, tipe data, tanggal, mata uang, dan referensi
master. - FR-ING-004 (P0): Menampilkan baris valid, warning, dan
error. - FR-ING-005 (P0): Mencegah duplikasi berdasarkan idempotency key
atau external reference. - FR-ING-006 (P1): API key/service credential
per integrasi. - FR-ING-007 (P1): Retry, dead-letter queue, dan
ingestion log. - FR-ING-008 (P1): Mapping field dan transform rules yang
versioned. - FR-ING-009 (P1): Menyimpan raw payload sesuai kebijakan
retensi. - FR-ING-010 (P1): Reprocess ingestion dengan audit trail.

## 5.5 Transaction Management

Jenis transaksi: - Revenue / sales - Direct material - Direct labor -
Manufacturing overhead - Operating expense - CAPEX (referensi/management
view) - Inventory movement/cost feed - Payroll cost feed -
Freight/logistics cost - Project cost - Adjustment - Accrual/deferral
feed (bila dibutuhkan) - FX revaluation input (fase lanjutan)

Requirement: - FR-TXN-001 (P0): Setiap transaksi memiliki tanggal, nomor
referensi, deskripsi, currency, amount, source, dan status. - FR-TXN-002
(P0): Transaksi memiliki transaction lines. - FR-TXN-003 (P0): Transaksi
dapat dikaitkan dengan COA, cost center, product/service,
customer/vendor, project, branch, dan dimensi lain. - FR-TXN-004 (P0):
Status draft, submitted, approved, posted, rejected, voided. -
FR-TXN-005 (P0): Posted transaction tidak dapat diedit langsung;
perubahan melalui reversal/adjustment. - FR-TXN-006 (P1): Approval
workflow bertingkat. - FR-TXN-007 (P1): Attachments dan evidence. -
FR-TXN-008 (P1): Period lock dan posting date validation. - FR-TXN-009
(P1): Reversal dan adjustment dengan relasi ke transaksi asal. -
FR-TXN-010 (P1): Bulk edit hanya untuk data draft dan harus diaudit.

## 5.6 Cost Classification

Setiap biaya dapat diklasifikasikan berdasarkan beberapa sumbu:

-   Direct / indirect
-   Fixed / variable / semi-variable / step cost
-   Product / period cost
-   Controllable / uncontrollable
-   Relevant / irrelevant untuk keputusan tertentu
-   Cash / non-cash
-   Recurring / non-recurring
-   Manufacturing / non-manufacturing
-   Standard / actual
-   Traceable / allocated
-   Operating / capital (management classification)

Sistem harus mengizinkan satu biaya memiliki beberapa atribut
klasifikasi secara bersamaan. Klasifikasi tidak boleh dipaksakan menjadi
satu dropdown tunggal.

## 5.7 Cost Accounting

Metode costing yang harus didukung:

1.  Direct costing / variable costing.
2.  Absorption costing.
3.  Job order costing.
4.  Process costing.
5.  Standard costing.
6.  Actual costing.
7.  Activity-Based Costing (ABC).
8.  Project costing.
9.  Service costing.
10. Multi-stage cost allocation.
11. Unit economics.

Requirement: - FR-CST-001 (P0): Hitung direct cost dan indirect cost. -
FR-CST-002 (P0): Hitung total cost dan unit cost. - FR-CST-003 (P0):
Mendukung actual cost per produk/layanan. - FR-CST-004 (P1): Mendukung
standard cost dan variance. - FR-CST-005 (P1): Mendukung job/process
costing. - FR-CST-006 (P1): Mendukung cost pool dan allocation driver. -
FR-CST-007 (P1): Mendukung ABC. - FR-CST-008 (P1): Mendukung multi-stage
allocation. - FR-CST-009 (P1): Menyimpan versi metode, asumsi, dan
periode costing. - FR-CST-010 (P1): Costing run dapat diulang secara
reproducible.

## 5.8 Cost Pool & Allocation

Metode alokasi: - Direct allocation - Step-down allocation - Reciprocal
allocation (iterative/matrix method) - Activity-Based Costing -
Allocation by percentage - Allocation by headcount - Allocation by labor
hours - Allocation by machine hours - Allocation by floor area -
Allocation by units/volume - Allocation by revenue - Allocation by
transaction count - Custom driver

Requirement: - FR-ALLOC-001 (P0): Membuat cost pool. - FR-ALLOC-002
(P0): Menentukan driver dan basis driver. - FR-ALLOC-003 (P0):
Menghitung rate per driver. - FR-ALLOC-004 (P0): Mengalokasikan cost
pool ke cost object. - FR-ALLOC-005 (P0): Rekonsiliasi total alokasi
dengan saldo pool. - FR-ALLOC-006 (P1): Urutan alokasi step-down. -
FR-ALLOC-007 (P1): Reciprocal allocation dengan convergence tolerance
dan iteration limit. - FR-ALLOC-008 (P1): Simpan run, input snapshot,
dan hasil. - FR-ALLOC-009 (P1): Simulasi perubahan driver. -
FR-ALLOC-010 (P1): Tampilkan unallocated balance dan penyebabnya.

## 5.9 Management P&L

-   FR-PNL-001 (P0): Menampilkan revenue, COGS/direct cost, gross
    profit, operating expenses, operating profit/EBIT, EBITDA (jika
    komponennya tersedia), EBT, dan net profit (jika data lengkap).
-   FR-PNL-002 (P0): Filter periode, entity, branch, department,
    product, project, dan currency.
-   FR-PNL-003 (P0): Actual vs budget vs prior period.
-   FR-PNL-004 (P0): Drill-down ke akun dan transaksi sumber.
-   FR-PNL-005 (P1): Contribution margin view.
-   FR-PNL-006 (P1): Segment profitability.
-   FR-PNL-007 (P1): Consolidated management view.
-   FR-PNL-008 (P1): Reconciliation status dan data completeness
    indicator.

## 5.10 Budget, Forecast, Variance, Scenario

-   FR-PLAN-001 (P0): Membuat budget per periode dan dimensi.
-   FR-PLAN-002 (P0): Actual vs budget.
-   FR-PLAN-003 (P0): Variance nominal dan persentase.
-   FR-PLAN-004 (P1): Static budget.
-   FR-PLAN-005 (P1): Flexible budget.
-   FR-PLAN-006 (P1): Zero-based budget.
-   FR-PLAN-007 (P1): Driver-based budget.
-   FR-PLAN-008 (P1): Rolling forecast.
-   FR-PLAN-009 (P1): Scenario base, optimistic, pessimistic, custom.
-   FR-PLAN-010 (P1): Versioning, approval, dan freeze forecast.
-   FR-PLAN-011 (P1): What-if simulation tanpa mengubah actual.
-   FR-PLAN-012 (P2): Monte Carlo simulation dan probabilistic forecast.

## 5.11 KPI & Scorecards

-   FR-KPI-001 (P0): KPI dictionary dengan definisi, formula, owner,
    frequency, unit, source, dan target.
-   FR-KPI-002 (P0): KPI dapat difilter berdasarkan dimensi organisasi.
-   FR-KPI-003 (P1): KPI threshold dan alert.
-   FR-KPI-004 (P1): Scorecard department, branch, business unit, dan
    organization.
-   FR-KPI-005 (P1): Trend, variance, dan drill-down.
-   FR-KPI-006 (P1): KPI memiliki formula version dan data lineage.

## 5.12 External Intelligence

-   FR-EXT-001 (P1): Mengambil data makro/industri dari sumber resmi
    atau provider.
-   FR-EXT-002 (P1): Mencatat sumber, timestamp, unit, frequency, dan
    metodologi.
-   FR-EXT-003 (P1): Menyimpan berita/indikator dengan deduplication.
-   FR-EXT-004 (P1): Memetakan faktor eksternal ke cost driver
    organisasi.
-   FR-EXT-005 (P1): Menghitung exposure dan financial impact scenario.
-   FR-EXT-006 (P1): Menyediakan review sebelum insight eksternal
    menjadi rekomendasi resmi.
-   FR-EXT-007 (P2): Alert berbasis threshold dan event.

## 5.13 AI Analyst

-   FR-AI-001 (P1): AI menjelaskan kinerja dan variance berdasarkan data
    yang telah dihitung.
-   FR-AI-002 (P1): AI menampilkan evidence dan referensi data.
-   FR-AI-003 (P1): AI membedakan fakta, kalkulasi, hipotesis, forecast,
    dan rekomendasi.
-   FR-AI-004 (P1): AI dapat menjawab pertanyaan dalam bahasa Indonesia.
-   FR-AI-005 (P1): AI tidak dapat mem-posting atau mengubah data
    aktual.
-   FR-AI-006 (P1): AI tidak boleh mengarang angka yang tidak tersedia.
-   FR-AI-007 (P1): AI dapat menyatakan data tidak cukup.
-   FR-AI-008 (P1): AI output disimpan dengan model, prompt version,
    data snapshot, timestamp, dan status review.
-   FR-AI-009 (P2): AI dapat menyusun draft management report dan action
    plan.

## 5.14 Reports & Export

-   FR-RPT-001 (P0): Export CSV/XLSX/PDF sesuai izin.
-   FR-RPT-002 (P0): Laporan memiliki filter dan period.
-   FR-RPT-003 (P1): Scheduled report.
-   FR-RPT-004 (P1): Saved views dan report templates.
-   FR-RPT-005 (P1): Watermark, generation timestamp, dan data snapshot
    ID.
-   FR-RPT-006 (P1): Export dicatat di audit log.

------------------------------------------------------------------------

# 6. Non-Functional Requirements (NFR)

  ------------------------------------------------------------------------
  ID                      Area                    Requirement baseline
  ----------------------- ----------------------- ------------------------
  NFR-PERF-001            Performance             Dashboard umum target
                                                  p95 \< 3 detik pada
                                                  beban dan data yang
                                                  disepakati

  NFR-PERF-002            Performance             Query besar menggunakan
                                                  pagination, indexes,
                                                  aggregation, dan
                                                  materialized views bila
                                                  tepat

  NFR-AVAIL-001           Availability            Target availability
                                                  ditetapkan per tier;
                                                  enterprise SLA
                                                  memerlukan hosting dan
                                                  support plan sesuai
                                                  kebutuhan

  NFR-SEC-001             Security                RLS aktif pada seluruh
                                                  tabel tenant

  NFR-SEC-002             Security                Secret tidak pernah
                                                  disimpan di frontend

  NFR-SEC-003             Security                MFA untuk privileged
                                                  roles sesuai kebijakan

  NFR-DATA-001            Data integrity          Financial calculation
                                                  memakai decimal
                                                  arithmetic

  NFR-DATA-002            Data integrity          Transaksi posted
                                                  immutable; koreksi
                                                  menggunakan
                                                  reversal/adjustment

  NFR-AUD-001             Audit                   Perubahan kritikal
                                                  tercatat append-only

  NFR-OFF-001             Offline                 Draft offline dapat
                                                  dibuat dan disinkronkan
                                                  secara idempotent

  NFR-OFF-002             Offline                 Data sensitif lokal
                                                  dilindungi dan
                                                  dibersihkan saat logout
                                                  sesuai kebijakan

  NFR-SCALE-001           Scalability             Multi-tenant dan
                                                  multi-entity

  NFR-OBS-001             Observability           Logging, metrics,
                                                  tracing/error
                                                  monitoring, dan alert

  NFR-UX-001              Usability               Responsive
                                                  desktop/tablet/mobile;
                                                  data-heavy workflow
                                                  dioptimalkan untuk
                                                  desktop

  NFR-ACC-001             Accessibility           Keyboard navigation,
                                                  focus state, semantic
                                                  labels, contrast

  NFR-PORT-001            Portability             API contract dan export
                                                  memungkinkan migrasi
                                                  data

  NFR-REC-001             Recovery                Backup dan restore diuji
                                                  berkala

  NFR-I18N-001            Localization            Locale, timezone, date,
                                                  number, currency format
                                                  configurable

  NFR-MAINT-001           Maintainability         TypeScript strict,
                                                  modular domain
                                                  architecture, tests,
                                                  migration history
  ------------------------------------------------------------------------

Angka target performa dan availability harus diuji ulang menggunakan
volume data, concurrency, region, dan service tier aktual; angka di atas
adalah target awal, bukan jaminan vendor.

------------------------------------------------------------------------

# 7. Domain Model dan Database Design

## 7.1 Prinsip Database

-   PostgreSQL sebagai relational source of truth.
-   UUID sebagai primary key.
-   `organization_id` pada seluruh data tenant.
-   `created_at`, `updated_at`, `created_by`, `updated_by` untuk entitas
    yang relevan.
-   `numeric(20,6)` atau presisi yang disepakati untuk nilai
    uang/kuantitas; jangan gunakan `float` untuk nilai keuangan.
-   Simpan currency code ISO 4217.
-   Simpan source reference dan lineage.
-   Gunakan soft-delete hanya untuk master/draft yang memang boleh
    diarsipkan; transaksi posted tidak dihapus.
-   Gunakan immutable calculation snapshots untuk hasil kalkulasi yang
    harus dapat direproduksi.
-   Terapkan foreign key, unique constraint, check constraint, dan index
    sesuai query pattern.
-   Semua waktu disimpan sebagai `timestamptz`; tanggal bisnis memakai
    `date` dan timezone organisasi.

## 7.2 Kelompok Tabel

### A. Tenant & IAM

-   `organizations`
-   `legal_entities`
-   `organization_members`
-   `roles`
-   `permissions`
-   `role_permissions`
-   `member_roles`
-   `user_preferences`
-   `organization_settings`

### B. Organization Structure & Master Data

-   `branches`
-   `departments`
-   `business_units`
-   `cost_centers`
-   `profit_centers`
-   `projects`
-   `products`
-   `product_categories`
-   `customers`
-   `vendors`
-   `employees`
-   `activities`
-   `machines`
-   `units_of_measure`
-   `currencies`
-   `exchange_rates`
-   `chart_of_accounts`
-   `account_mappings`
-   `dimension_definitions`
-   `dimension_values`

### C. Period & Transaction

-   `fiscal_years`
-   `accounting_periods`
-   `transactions`
-   `transaction_lines`
-   `transaction_attachments`
-   `transaction_approvals`
-   `transaction_reversals`
-   `posting_batches`
-   `source_systems`
-   `ingestion_jobs`
-   `ingestion_rows`
-   `external_id_mappings`

### D. Cost Accounting

-   `cost_classifications`
-   `cost_objects`
-   `cost_pools`
-   `cost_pool_members`
-   `cost_drivers`
-   `cost_driver_values`
-   `allocation_rules`
-   `allocation_rule_steps`
-   `allocation_runs`
-   `allocation_results`
-   `costing_methods`
-   `costing_runs`
-   `costing_results`
-   `standard_costs`
-   `cost_variance_results`

### E. Planning & Performance

-   `budgets`
-   `budget_versions`
-   `budget_lines`
-   `forecasts`
-   `forecast_versions`
-   `forecast_lines`
-   `scenarios`
-   `scenario_assumptions`
-   `scenario_results`
-   `kpi_definitions`
-   `kpi_targets`
-   `kpi_results`
-   `scorecards`

### F. Intelligence & AI

-   `economic_indicators`
-   `external_events`
-   `external_sources`
-   `industry_templates`
-   `industry_template_versions`
-   `organization_exposures`
-   `impact_assessments`
-   `ai_analyses`
-   `ai_evidence`
-   `ai_prompt_versions`
-   `ai_feedback`

### G. Governance & Platform

-   `approval_workflows`
-   `approval_steps`
-   `audit_logs`
-   `period_locks`
-   `formula_definitions`
-   `formula_versions`
-   `calculation_runs`
-   `calculation_run_inputs`
-   `calculation_run_outputs`
-   `integration_connections`
-   `api_credentials`
-   `webhook_events`
-   `sync_operations`
-   `notification_events`
-   `report_jobs`

## 7.3 Contoh SQL Supabase --- Foundation Migration

> Catatan: berikut adalah starter migration yang menunjukkan pola inti
> tenant, transaction, RLS, dan audit. Ini bukan pengganti seluruh DDL
> tabel dalam daftar domain model. Implementasi produksi harus membuat
> migration lanjutan per domain, menerapkan RLS pada setiap tabel
> tenant, dan menguji setiap policy menggunakan role nyata.

``` sql
create extension if not exists pgcrypto;

create schema if not exists app_private;

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  base_currency char(3) not null default 'IDR',
  timezone text not null default 'Asia/Jakarta',
  fiscal_year_start_month smallint not null default 1
    check (fiscal_year_start_month between 1 and 12),
  status text not null default 'active'
    check (status in ('active','suspended','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.organization_members (
  organization_id uuid not null references public.organizations(id),
  user_id uuid not null references auth.users(id),
  status text not null default 'active'
    check (status in ('invited','active','suspended','removed')),
  created_at timestamptz not null default now(),
  primary key (organization_id, user_id)
);

create table public.roles (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id),
  code text not null,
  name text not null,
  is_system boolean not null default false,
  created_at timestamptz not null default now(),
  unique (organization_id, code)
);

create table public.member_roles (
  organization_id uuid not null,
  user_id uuid not null,
  role_id uuid not null references public.roles(id),
  created_at timestamptz not null default now(),
  primary key (organization_id, user_id, role_id),
  foreign key (organization_id, user_id)
    references public.organization_members(organization_id, user_id)
);

create table public.branches (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  code text not null,
  name text not null,
  status text not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, code),
  unique (organization_id, id)
);

create table public.cost_centers (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  branch_id uuid,
  code text not null,
  name text not null,
  parent_id uuid references public.cost_centers(id),
  cost_center_type text not null default 'operational',
  status text not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, code),
  unique (organization_id, id),
  foreign key (organization_id, branch_id)
    references public.branches(organization_id, id)
);

create table public.currencies (
  code char(3) primary key,
  name text not null,
  minor_units smallint not null default 2
);

create table public.exchange_rates (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  from_currency char(3) not null references public.currencies(code),
  to_currency char(3) not null references public.currencies(code),
  rate_date date not null,
  rate_type text not null check (rate_type in ('spot','average','closing','budget','custom')),
  rate numeric(24,10) not null check (rate > 0),
  source text,
  created_at timestamptz not null default now(),
  unique (organization_id, from_currency, to_currency, rate_date, rate_type)
);

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  branch_id uuid,
  transaction_no text not null,
  transaction_type text not null,
  transaction_date date not null,
  posting_date date,
  currency char(3) not null references public.currencies(code),
  status text not null default 'draft'
    check (status in ('draft','submitted','approved','posted','rejected','voided')),
  source_type text not null default 'manual',
  source_reference text,
  idempotency_key text,
  description text,
  total_amount numeric(20,6) not null default 0,
  created_by uuid references auth.users(id),
  updated_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, transaction_no),
  unique (organization_id, id),
  unique (organization_id, idempotency_key),
  foreign key (organization_id, branch_id)
    references public.branches(organization_id, id)
);

create table public.transaction_lines (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  transaction_id uuid not null,
  line_no integer not null,
  account_code text,
  cost_center_id uuid,
  description text,
  quantity numeric(20,6),
  unit_of_measure text,
  unit_price numeric(20,6),
  amount numeric(20,6) not null,
  direct_indirect text check (direct_indirect in ('direct','indirect')),
  fixed_variable text check (fixed_variable in ('fixed','variable','semi_variable','step')),
  product_ref uuid,
  project_ref uuid,
  created_at timestamptz not null default now(),
  unique (transaction_id, line_no),
  foreign key (organization_id, transaction_id)
    references public.transactions(organization_id, id),
  foreign key (organization_id, cost_center_id)
    references public.cost_centers(organization_id, id)
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  actor_user_id uuid references auth.users(id),
  action text not null,
  resource_type text not null,
  resource_id uuid,
  before_data jsonb,
  after_data jsonb,
  request_id text,
  ip_hash text,
  created_at timestamptz not null default now()
);

create index transactions_org_date_idx
  on public.transactions (organization_id, transaction_date desc);
create index transactions_org_status_idx
  on public.transactions (organization_id, status);
create index transaction_lines_org_txn_idx
  on public.transaction_lines (organization_id, transaction_id);
create index audit_logs_org_created_idx
  on public.audit_logs (organization_id, created_at desc);

create or replace function app_private.is_org_member(p_org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.organization_members m
    where m.organization_id = p_org_id
      and m.user_id = (select auth.uid())
      and m.status = 'active'
  );
$$;

revoke all on function app_private.is_org_member(uuid) from public;
grant execute on function app_private.is_org_member(uuid) to authenticated;

alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.branches enable row level security;
alter table public.cost_centers enable row level security;
alter table public.exchange_rates enable row level security;
alter table public.transactions enable row level security;
alter table public.transaction_lines enable row level security;
alter table public.audit_logs enable row level security;

create policy "org members can read organization"
on public.organizations for select to authenticated
using (app_private.is_org_member(id));

create policy "members can read own organization membership"
on public.organization_members for select to authenticated
using (app_private.is_org_member(organization_id));

create policy "tenant members read branches"
on public.branches for select to authenticated
using (app_private.is_org_member(organization_id));

create policy "tenant members read cost centers"
on public.cost_centers for select to authenticated
using (app_private.is_org_member(organization_id));

create policy "tenant members read exchange rates"
on public.exchange_rates for select to authenticated
using (app_private.is_org_member(organization_id));

create policy "tenant members read transactions"
on public.transactions for select to authenticated
using (app_private.is_org_member(organization_id));

create policy "tenant members insert draft transactions"
on public.transactions for insert to authenticated
with check (
  app_private.is_org_member(organization_id)
  and status = 'draft'
  and created_by = (select auth.uid())
);

create policy "tenant members read transaction lines"
on public.transaction_lines for select to authenticated
using (app_private.is_org_member(organization_id));

create policy "tenant members read audit logs"
on public.audit_logs for select to authenticated
using (app_private.is_org_member(organization_id));
```

### Production hardening untuk SQL

1.  Buat policy `INSERT`, `UPDATE`, `DELETE`, `APPROVE`, dan `POST`
    berdasarkan permission, bukan sekadar membership.
2.  Batasi perubahan transaksi berdasarkan status. Posted/approved tidak
    boleh diubah langsung.
3.  Pastikan seluruh foreign key lintas tabel mengikat `organization_id`
    agar tidak terjadi cross-tenant reference.
4.  Jangan memberi user biasa hak update/delete pada audit log.
5.  Buat trigger `updated_at` yang konsisten.
6.  Buat trigger atau service untuk audit event; jangan mengandalkan UI.
7.  Simpan API secret dalam secret store, bukan tabel yang dapat dibaca
    client.
8.  Pertimbangkan partitioning untuk transaksi/audit besar setelah
    volume dan query pattern terukur.
9.  Gunakan migration terpisah: `001_foundation`, `002_master_data`,
    `003_transactions`, `004_costing`, `005_planning`,
    `006_intelligence`, `007_security_policies`, `008_indexes_views`.
10. Lakukan RLS penetration test menggunakan akun dari tenant berbeda.

------------------------------------------------------------------------

# 8. Formula Dictionary dan Financial Logic

Semua formula harus disimpan dalam `formula_definitions` dan
`formula_versions` dengan metadata: - Formula code - Nama - Deskripsi -
Domain - Input fields - Output unit - Formula expression /
implementation key - Effective from/to - Version - Rounding rule -
Owner/approver - Test cases - Status: draft, approved, retired

## 8.1 Notasi

-   `R` = Revenue
-   `Q` = Quantity / volume
-   `FC` = Fixed Cost
-   `VC` = Variable Cost
-   `VCu` = Variable Cost per Unit
-   `SP` = Selling Price per Unit
-   `CM` = Contribution Margin
-   `CMR` = Contribution Margin Ratio
-   `C` = Cost
-   `B` = Budget
-   `A` = Actual
-   `PY` = Prior Year
-   `FX` = Exchange Rate

## 8.2 Revenue

  -----------------------------------------------------------------------
  Metric                  Formula                 Catatan
  ----------------------- ----------------------- -----------------------
  Gross Revenue           Σ gross sales           Sebelum diskon/retur
                                                  sesuai definisi

  Net Revenue             Gross Revenue −         Konsisten dengan policy
                          Discount − Returns −    
                          Allowances              

  Revenue Growth          (Current Revenue −      Jika prior = 0,
                          Prior Revenue) / Prior  tampilkan N/A
                          Revenue                 

  Revenue per Unit        Net Revenue / Units     Volume harus valid
                          Sold                    

  ASP                     Net Revenue / Units     Average Selling Price
                          Sold                    

  Sales Mix               Segment Revenue / Total Total mix idealnya 100%
                          Revenue                 

  Budget Achievement      Actual Revenue / Budget Tampilkan N/A jika
                          Revenue                 budget 0

  Price Variance          (Actual Price − Budget  Isolasi efek harga
                          Price) × Actual Volume  

  Volume Variance         (Actual Volume − Budget Isolasi efek volume
                          Volume) × Budget Price  

  Mix Variance            Actual mix effect vs    Perlu formula per
                          budget mix              produk/segmen
  -----------------------------------------------------------------------

## 8.3 Cost

  -----------------------------------------------------------------------
  Metric                              Formula
  ----------------------------------- -----------------------------------
  Total Cost                          Σ biaya yang masuk scope

  Direct Cost                         Direct Material + Direct Labor +
                                      Direct Expense

  Indirect Cost                       Σ indirect cost

  Manufacturing Cost                  Direct Material + Direct Labor +
                                      Manufacturing Overhead

  Prime Cost                          Direct Material + Direct Labor

  Conversion Cost                     Direct Labor + Manufacturing
                                      Overhead

  Unit Cost                           Total Cost / Good Units

  Cost Ratio                          Cost / Revenue

  Cost per Employee                   Relevant Cost / Average Headcount

  Cost per Transaction                Relevant Cost / Transaction Count

  Cost Efficiency                     Standard Cost / Actual Cost atau
                                      output per input; definisi harus
                                      dinyatakan

  Cost Reduction                      Prior Cost − Current Cost

  Cost Reduction %                    (Prior Cost − Current Cost) / Prior
                                      Cost
  -----------------------------------------------------------------------

## 8.4 Profitability

  -----------------------------------------------------------------------
  Metric                              Formula
  ----------------------------------- -----------------------------------
  Gross Profit                        Net Revenue − COGS

  Gross Margin                        Gross Profit / Net Revenue

  Contribution Margin                 Net Revenue − Variable Cost

  Contribution Margin Ratio           Contribution Margin / Net Revenue

  EBITDA                              EBIT + Depreciation + Amortization

  EBIT                                Revenue − Operating Expenses sesuai
                                      mapping

  EBT                                 EBIT − Net Interest Expense ± Other
                                      Non-operating Items

  Net Profit                          EBT − Income Tax Expense

  Net Profit Margin                   Net Profit / Net Revenue

  Operating Leverage                  Contribution Margin / EBIT;
                                      interpretasi hati-hati bila EBIT ≤
                                      0
  -----------------------------------------------------------------------

Pastikan mapping akun untuk EBITDA, EBIT, EBT, dan net profit
disepakati. Jangan menghitung komponen yang tidak tersedia seolah-olah
nol tanpa data completeness warning.

## 8.5 Break-Even dan Target Profit

\[ CM_u = SP - VCu \]

\[ BEP\_{units} = `\frac{FC}{SP - VCu}`{=tex} \]

\[ CMR = `\frac{Revenue - Variable\ Cost}{Revenue}`{=tex} \]

\[ BEP\_{revenue} = `\frac{FC}{CMR}`{=tex} \]

\[ Target Units = `\frac{FC + Target\ Profit}{SP - VCu}`{=tex} \]

\[ Margin of Safety = Actual Sales - BEP Sales \]

\[ MOS% = `\frac{Actual\ Sales - BEP\ Sales}{Actual\ Sales}`{=tex} \]

Validasi: jika `SP <= VCu`, BEP tidak finite/layak; tampilkan kondisi
tidak feasible.

## 8.6 Working Capital & Cash Conversion

  -----------------------------------------------------------------------
  Metric                              Formula
  ----------------------------------- -----------------------------------
  Current Ratio                       Current Assets / Current
                                      Liabilities

  Quick Ratio                         (Cash + Marketable Securities + Net
                                      Receivables) / Current Liabilities

  Net Working Capital                 Current Assets − Current
                                      Liabilities

  DSO                                 Average Accounts Receivable /
                                      Credit Sales × Days

  DIO                                 Average Inventory / COGS × Days

  DPO                                 Average Accounts Payable / Credit
                                      Purchases × Days

  CCC                                 DSO + DIO − DPO

  Inventory Turnover                  COGS / Average Inventory

  AR Turnover                         Credit Sales / Average AR

  AP Turnover                         Credit Purchases / Average AP
  -----------------------------------------------------------------------

Jika data pembelian kredit tidak tersedia, jangan otomatis menggantinya
dengan COGS tanpa label proxy.

## 8.7 Productivity & Operations

  Metric                 Formula
  ---------------------- ----------------------------------------
  Labor Productivity     Output / Labor Hours
  Machine Productivity   Output / Machine Hours
  Utilization            Actual Operating Time / Available Time
  Yield                  Good Output / Total Input
  Scrap Rate             Scrap Quantity / Total Input
  Defect Rate            Defective Units / Total Units
  Waste Rate             Waste Quantity / Total Input
  OEE                    Availability × Performance × Quality

Definisi output dan denominator harus mengikuti industry template.

## 8.8 Cost Allocation

\[ Activity Rate = `\frac{Cost\ Pool}{Total\ Driver\ Quantity}`{=tex} \]

\[ Allocated Cost\_{object} = Activity Rate
`\times `{=tex}Driver Usage\_{object} \]

\[ Unallocated Balance = Pool Cost - `\sum `{=tex}Allocated Cost \]

Reconciliation: \[ Pool Cost = Allocated Cost + Unallocated Balance \]

Unallocated balance harus ditampilkan dan tidak boleh disembunyikan
melalui rounding tanpa penjelasan.

## 8.9 Standard Cost Variances

Gunakan notasi: - `AQ` actual quantity - `SQ` standard quantity
allowed - `AP` actual price - `SP` standard price - `AH` actual hours -
`SH` standard hours allowed - `AR` actual rate - `SR` standard rate

Material: \[ Material Price Variance = AQ `\times `{=tex}(AP - SP) \] \[
Material Usage Variance = SP `\times `{=tex}(AQ - SQ) \]

Labor: \[ Labor Rate Variance = AH `\times `{=tex}(AR - SR) \] \[
Labor Efficiency Variance = SR `\times `{=tex}(AH - SH) \]

Variable overhead: \[ VOH Spending Variance = Actual VOH - (AH
`\times `{=tex}Standard VOH Rate) \] \[ VOH Efficiency Variance =
Standard VOH Rate `\times `{=tex}(AH - SH) \]

Fixed overhead: \[ FOH Budget Variance = Actual FOH - Budgeted FOH \] \[
FOH Volume Variance = Budgeted FOH - Applied FOH \]

Konvensi favorable/unfavorable harus ditetapkan konsisten per metric;
jangan mengandalkan tanda plus/minus saja.

## 8.10 Foreign Currency

\[ Base Amount = Foreign Amount `\times `{=tex}FX Rate \]

Simpan sekurang-kurangnya: - Transaction currency - Functional
currency - Reporting currency - Transaction-date rate - Recognition-date
rate - Settlement-date rate - Closing rate (jika remeasurement
diperlukan) - FX source dan timestamp

Realized/unrealized FX gain/loss harus menggunakan kebijakan dan rate
type yang jelas. Jangan menimpa original foreign amount atau original
rate.

## 8.11 Variance Analysis

\[ Variance = Actual - Budget \]

\[ Variance% = `\frac{Actual - Budget}{|Budget|}`{=tex} \]

Jika budget nol, hasil persentase menjadi N/A/undefined, bukan infinity.
Untuk cost, kenaikan biaya biasanya adverse; untuk revenue, kenaikan
pendapatan biasanya favorable. Sistem harus memakai metric-specific
favorable logic.

## 8.12 Flexible Budget

\[ Flexible Budget = Fixed Cost Budget + (Variable Rate
`\times `{=tex}Actual Activity) \]

Pisahkan: - Static budget variance - Flexible budget variance -
Activity/volume variance

## 8.13 Macro / External Impact

Contoh model dampak: \[ Estimated Impact = Exposure Amount
`\times `{=tex}External Change `\times `{=tex}Sensitivity \]

Contoh: exposure biaya impor × perubahan kurs × sensitivitas kurs.
Sensitivity harus ditetapkan sebagai parameter yang memiliki
sumber/owner, bukan ditebak AI.

### Risk/Impact Priority Score (RPS)

Faktor dan bobot baseline: - Financial exposure: 30% - Operational
dependency: 20% - Business sensitivity: 20% - Probability: 15% -
Duration: 10% - Lack of controllability: 5%

\[ RPS = `\sum`{=tex}(FactorScore_i `\times `{=tex}Weight_i) \]

Skala faktor 1--5. Skor adalah alat prioritisasi internal, bukan
probabilitas statistik kecuali dikalibrasi dengan data historis.

## 8.14 Monte Carlo

-   Tentukan variabel input dan distribusinya.
-   Gunakan data historis bila memadai.
-   Bila menggunakan asumsi, beri label `illustrative assumption`.
-   Jalankan simulasi dengan seed yang dapat direproduksi.
-   Laporkan P10, P50, P90, mean, standard deviation, dan probability of
    loss.
-   Catat jumlah iterasi, seed, distribution parameters, dan formula
    version.
-   Monte Carlo tidak menggantikan judgment dan validasi model.

------------------------------------------------------------------------

# 9. Calculation Engine Specification

## 9.1 Pipeline

`Ingest → Validate → Normalize → Classify → Map → Allocate → Calculate → Reconcile → Snapshot → Analyze → Publish`

Tahapan:

1.  **Ingest**: menerima data dari manual, file, API.
2.  **Validate**: validasi schema, required fields, referensi, tanggal,
    currency.
3.  **Normalize**: standardisasi date, number, unit, currency, entity.
4.  **Classify**: klasifikasi COA, direct/indirect, fixed/variable, cost
    category.
5.  **Map**: mapping external IDs ke internal master.
6.  **Allocate**: alokasi cost pool dan activity driver.
7.  **Calculate**: formula registry, costing, KPI, P&L, variance.
8.  **Reconcile**: kontrol total, cross-footing, allocation
    reconciliation.
9.  **Snapshot**: simpan input/output dan version.
10. **Analyze**: variance drivers, trends, anomalies.
11. **Publish**: tampilkan hanya hasil dengan status valid sesuai
    policy.

## 9.2 Engine Requirements

-   Pure calculation functions untuk formula inti.
-   Decimal arithmetic.
-   Formula versioning.
-   Deterministic output untuk input dan versi yang sama.
-   Idempotent run.
-   Calculation run status: queued, running, succeeded, failed,
    cancelled.
-   Error object per formula/record.
-   Reconciliation summary.
-   Input/output hash.
-   Assumption version.
-   FX rate version.
-   Actor dan timestamp.
-   Retry hanya untuk operasi yang aman diulang.

## 9.3 TypeScript Contract Contoh

``` ts
export type CalculationStatus =
  | "queued" | "running" | "succeeded" | "failed" | "cancelled";

export interface CalculationContext {
  organizationId: string;
  periodStart: string;
  periodEnd: string;
  baseCurrency: string;
  reportingCurrency: string;
  formulaVersion: string;
  fxRateSetId?: string;
  assumptionSetId?: string;
  scenarioId?: string;
  calculationRunId: string;
}

export interface CalculationInput {
  key: string;
  value: string; // Decimal string; avoid JS float for money
  unit?: string;
  sourceRef?: string;
}

export interface CalculationResult {
  key: string;
  value: string;
  unit?: string;
  formulaCode: string;
  formulaVersion: string;
  warnings: string[];
  evidenceRefs: string[];
}

export interface CalculationEngine {
  calculate(
    context: CalculationContext,
    inputs: CalculationInput[]
  ): Promise<CalculationResult[]>;
}
```

Gunakan library decimal yang teruji (misalnya `decimal.js` atau
ekuivalen). Jangan mengubah angka decimal menjadi `number` untuk operasi
finansial inti.

## 9.4 Calculation Controls

-   Input completeness check.
-   Duplicate transaction check.
-   Currency/rate availability check.
-   Closed period check.
-   Negative quantity/amount check sesuai tipe transaksi.
-   Unit-of-measure compatibility.
-   Allocation driver total \> 0.
-   Cost pool reconciliation.
-   P&L cross-footing.
-   Budget/forecast version check.
-   Formula effective-date check.
-   Stale snapshot warning.
-   Data freshness indicator.

------------------------------------------------------------------------

# 10. Industry Template Framework

## 10.1 Tujuan

Industry template menyediakan default COA mapping, cost classification,
cost driver, KPI, costing method, formula, budget driver, dan dashboard.
Template adalah konfigurasi awal, bukan aturan universal yang tidak
dapat diubah.

## 10.2 Industri yang Dicakup

### Manufacturing

-   Food & beverage manufacturing
-   Automotive
-   Garment/textile
-   Chemical
-   Packaging
-   Electronics
-   Furniture
-   Building materials
-   Consumer goods

### Food & Beverage

-   Restaurant
-   Cafe
-   Bakery
-   Catering
-   Cloud kitchen
-   Franchise

### Retail & Distribution

-   Retail store
-   E-commerce
-   Wholesale
-   Distributor
-   FMCG distribution

### Construction & Property

-   Contractor
-   Infrastructure
-   Property developer
-   Real estate management

### Logistics & Transportation

-   Freight forwarding
-   Trucking
-   Warehousing
-   Courier
-   Fleet operator

### Services

-   Automotive workshop
-   Shoecare / repair
-   Healthcare
-   Hospitality
-   Education
-   Professional services
-   Software / SaaS
-   Telecommunications

### Resource & Utilities

-   Agriculture
-   Plantation
-   Mining
-   Energy
-   Utilities

## 10.3 Contoh Konfigurasi Template

``` json
{
  "template_code": "manufacturing_general",
  "version": "1.0.0",
  "industry": "manufacturing",
  "costing_methods": ["actual", "standard", "absorption", "abc"],
  "cost_drivers": [
    "machine_hours",
    "labor_hours",
    "production_units",
    "material_kg",
    "setup_count"
  ],
  "kpis": [
    "unit_cost",
    "yield",
    "scrap_rate",
    "oee",
    "material_variance",
    "labor_efficiency"
  ],
  "required_dimensions": [
    "plant",
    "production_line",
    "product",
    "work_order"
  ]
}
```

## 10.4 Template Activation

1.  Pilih industri dan sub-industri.
2.  Preview COA mapping, driver, KPI, formula, dan dashboard.
3.  Pilih item yang akan diaktifkan.
4.  Map ke master data organisasi.
5.  Review gap dan missing fields.
6.  Approve template configuration.
7.  Simpan template version yang digunakan.
8.  Perubahan template berikutnya tidak boleh mengubah hasil historis
    tanpa recalculation run yang eksplisit.

------------------------------------------------------------------------

# 11. Budget, Forecast, Scenario & Planning

## 11.1 Jenis Budget

-   Static budget
-   Flexible budget
-   Zero-based budget
-   Incremental budget
-   Driver-based budget
-   Department budget
-   Project budget
-   CAPEX budget
-   OPEX budget
-   Cash budget
-   Headcount/payroll budget
-   Production/material budget

## 11.2 Driver-Based Budget

Contoh: - Revenue = Volume × Average Selling Price. - Material cost =
Production volume × Material usage per unit × Material price. - Labor
cost = Labor hours × Labor rate. - Energy cost = Machine hours × Energy
consumption rate × Tariff. - Freight cost = Shipment volume × Freight
rate. - Payroll = Headcount × Average compensation + benefits. - Rent =
Contracted rent by location and period.

Semua driver harus memiliki owner, source, frequency, effective date,
dan assumption version.

## 11.3 Forecast

-   Forecast version memiliki status draft, submitted, approved, frozen.
-   Forecast dapat menggunakan actual-to-date dan forecast remainder.
-   Rolling forecast harus memiliki horizon yang jelas (misalnya 12
    bulan ke depan).
-   Forecast tidak boleh menimpa actual.
-   Reforecast harus menyimpan versi sebelumnya.

## 11.4 Scenario

-   Base
-   Optimistic
-   Pessimistic
-   Custom

Setiap scenario memiliki: - Assumption set - Variable changes - Formula
version - Run ID - Result snapshot - Comparison to baseline - Owner -
Approval state

Scenario output harus terpisah dari actual ledger dan official budget.

------------------------------------------------------------------------

# 12. External Economic & Industry Intelligence

## 12.1 Sumber Data yang Diprioritaskan

Sumber resmi dan/atau provider terverifikasi, sesuai ketersediaan API
dan lisensi: - Badan Pusat Statistik (BPS) - Bank Indonesia -
Kementerian Keuangan - Kementerian ESDM - Kementerian Perindustrian -
World Bank - International Monetary Fund (IMF) - Otoritas/instansi
regulator sektoral - Asosiasi industri - Provider data
berita/komoditas/FX sesuai lisensi

Ketersediaan API, frekuensi, biaya, batas penggunaan, dan izin
redistribusi harus diverifikasi sebelum integrasi.

## 12.2 Data Ingestion Flow

`Fetch → Validate Source → Normalize → Deduplicate → Classify → Industry Mapping → Exposure Mapping → Impact Calculation → Human Review → Publish`

Simpan: - Source name - Source URL/reference - Published timestamp -
Retrieved timestamp - Data period - Unit - Currency - Frequency -
Methodology - License/usage note - Confidence/quality status

## 12.3 Exposure Mapping

Contoh eksposur: - FX exposure - Energy exposure - Wage exposure -
Commodity exposure - Interest rate exposure - Freight exposure - Demand
exposure - Tax/regulatory exposure

Setiap exposure memiliki nominal basis, sensitivity, operational
dependency, owner, dan evidence.

## 12.4 News-to-Financial-Impact Workflow

1.  Ingest berita/indikator.
2.  Deduplicate dan identifikasi sumber.
3.  Klasifikasikan topik.
4.  Hubungkan ke industri dan cost driver.
5.  Cocokkan dengan exposure organisasi.
6.  Hitung estimasi dampak berdasarkan parameter yang disetujui.
7.  Tampilkan scenario dan confidence.
8.  Minta review manusia.
9.  Simpan keputusan dan action item.

AI tidak boleh otomatis mengubah official budget atau forecast.

------------------------------------------------------------------------

# 13. Integrated AI Analyst

## 13.1 Arsitektur

AI berjalan di server-side service/Edge Function melalui provider
adapter. Frontend tidak memegang provider secret. AI hanya menerima data
yang telah disaring berdasarkan authorization dan kebutuhan pertanyaan.

`User Query → AuthZ → Context Builder → Validated Financial Snapshot → Prompt/Tool Orchestration → LLM Provider → Schema Validation → Evidence Check → Response → Audit`

## 13.2 Modul AI

1.  Financial Narrator
2.  Cost Detective
3.  Variance Analyst
4.  Profitability Analyst
5.  Cash Flow Analyst
6.  Forecast Assistant
7.  Scenario Explainer
8.  Macro Impact Analyst
9.  Cost Optimization Advisor
10. Executive Advisor
11. Management Report Writer
12. Data Quality Assistant

## 13.3 Format Output Terstruktur

``` json
{
  "summary": "Ringkasan singkat",
  "observed_facts": [],
  "calculated_results": [],
  "hypotheses": [],
  "forecast": [],
  "recommendations": [],
  "risks": [],
  "evidence": [
    {
      "metric": "gross_margin",
      "period": "2026-10",
      "value": "0.325",
      "source_snapshot_id": "..."
    }
  ],
  "data_gaps": [],
  "confidence": {
    "level": "medium",
    "reason": "..."
  },
  "requires_human_review": true
}
```

## 13.4 AI Guardrails

-   AI tidak boleh mengarang angka atau sumber.
-   AI harus menyebut periode, currency, dan scope data.
-   AI harus mengungkap data yang hilang.
-   AI tidak boleh menyamakan korelasi dengan sebab-akibat.
-   AI tidak boleh mengklaim rekomendasi pasti meningkatkan profit.
-   AI harus memisahkan fakta, kalkulasi, hipotesis, forecast, dan
    rekomendasi.
-   AI tidak boleh mem-posting transaksi atau menyetujui perubahan.
-   Output penting harus dapat ditinjau manusia.
-   Prompt injection dari data eksternal harus diperlakukan sebagai
    untrusted content.
-   Simpan prompt version, model/provider, context snapshot, response
    schema, token/cost metadata, dan reviewer.
-   Batasi data sensitif yang dikirim ke model; gunakan
    masking/minimization sesuai policy.

## 13.5 Contoh Narrative Analysis

Format rekomendasi: 1. **What:** Apa yang terjadi berdasarkan data. 2.
**So What:** Mengapa hal tersebut penting terhadap profitabilitas/cash
flow. 3. **Why:** Driver yang teridentifikasi dan tingkat kepastian. 4.
**Now What:** Tindakan, owner, deadline, dan KPI keberhasilan.

AI harus menyebut jika penyebab hanya dugaan dan memerlukan validasi
operasional.

------------------------------------------------------------------------

# 14. UI/UX Product Design

## 14.1 Design Direction

Konsep: **Professional Financial Intelligence Terminal**.

-   Dark theme sebagai default.
-   Light theme sebagai alternatif.
-   Typography: Inter.
-   Layout: information-dense tetapi terstruktur.
-   Prioritaskan readability, data hierarchy, drill-down, dan workflow.
-   Desktop-first untuk analisis data berat; responsive untuk
    tablet/mobile.
-   Hindari chart dekoratif yang tidak membantu keputusan.

## 14.2 Design Tokens Baseline

  Token            Arah desain
  ---------------- -------------------------------
  App background   Deep navy / charcoal
  Surface          Layered dark slate
  Primary accent   Cyan / teal
  Success          Green
  Warning          Amber
  Danger           Red
  Neutral          Gray
  Typography       Inter
  Numeric          Tabular numerals
  Radius           Konsisten, moderat
  Density          Compact / comfortable setting

Nilai warna final ditetapkan dalam design system dan diuji untuk
contrast accessibility.

## 14.3 Navigation

### Overview

-   Executive Dashboard
-   Alerts & Tasks

### Financial Management

-   Transactions
-   Management P&L
-   Cost Management
-   Cost Allocation
-   Unit Economics
-   Cash Flow & Working Capital

### Planning & Control

-   Budget
-   Forecast
-   Variance
-   Scenario Simulation
-   Approval Center

### Business Intelligence

-   KPI Scorecards
-   Profitability Analysis
-   Product / Customer / Project Analysis
-   Industry Benchmark (jika data tersedia)

### AI Intelligence

-   AI Analyst
-   Cost Detective
-   Macro Intelligence
-   Report Writer

### Administration

-   Organization
-   Users & Roles
-   Master Data
-   Industry Templates
-   Formula Registry
-   Integrations
-   Audit Logs
-   System Settings

## 14.4 Dashboard

### Executive Dashboard

-   Net revenue
-   Gross profit and margin
-   Contribution margin
-   EBITDA/EBIT (data completeness-aware)
-   Operating cost
-   Cash and working capital indicators
-   Actual vs budget
-   Forecast
-   Key risks and action items
-   AI executive narrative

### Cost Management Dashboard

-   Direct vs indirect cost
-   Fixed vs variable cost
-   Cost by category/cost center/product
-   Unit cost trend
-   Cost pool allocation
-   Unallocated balance
-   Standard vs actual variance
-   Cost driver contribution

### Financial Analysis Dashboard

-   Management P&L
-   Profitability by segment
-   Revenue and cost mix
-   Margin bridge
-   Period-over-period analysis
-   Drill-down to transactions

### Budget & Forecast Dashboard

-   Budget vs actual
-   Forecast vs budget
-   Forecast accuracy
-   Department spending
-   Scenario comparison
-   Assumption register

### Economic Intelligence Dashboard

-   FX, energy, wage, commodity, freight, interest, demand indicators
-   Exposure map
-   Potential impact
-   Event/news timeline
-   Source and freshness metadata

## 14.5 Common UI Patterns

-   Global filters: organization, legal entity, branch, department,
    period, currency, scenario.
-   Table: sorting, search, filter, pagination, column visibility,
    resize, grouping, export.
-   Saved views.
-   Drill-down.
-   Breadcrumb.
-   Empty/loading/error/stale states.
-   Data freshness badge.
-   Reconciliation status.
-   Inline validation.
-   Approval history.
-   Audit timeline.
-   Accessible keyboard interaction.

## 14.6 UX Rules

-   Jangan menampilkan KPI tanpa definisi dan period.
-   Selalu tampilkan currency dan unit.
-   Gunakan favorable/unfavorable label sesuai jenis metric.
-   Tampilkan data completeness dan stale-data warning.
-   Jangan menyembunyikan negative values atau unallocated cost.
-   Chart harus dapat dihubungkan ke data tabel dan sumber.
-   AI insight harus dapat dibuka evidence-nya.

------------------------------------------------------------------------

# 15. Offline Hybrid Architecture

## 15.1 Prinsip

Offline mode adalah kemampuan bekerja pada subset workflow, bukan
salinan penuh backend. Server tetap menjadi authority untuk permission,
approval, posting, calculation snapshot, dan data final.

## 15.2 Fitur yang Dapat Offline

-   Membaca data/dashboard yang sebelumnya di-cache dan diizinkan.
-   Membuat draft transaksi.
-   Mengedit draft lokal.
-   Menambahkan catatan dan attachment yang didukung.
-   Melihat master data cache yang masih berlaku.
-   Menyusun draft input operasional.

## 15.3 Fitur yang Memerlukan Online

-   Approval/rejection.
-   Posting/voiding.
-   Period lock/unlock.
-   Perubahan permission.
-   Recalculation final.
-   AI analysis.
-   External news/macro refresh.
-   Perubahan formula produksi.
-   Final report generation bila memerlukan data terbaru.

## 15.4 Arsitektur Sync

`UI → IndexedDB → Local Outbox → Sync Worker → API/Edge Function → Server Validation → Idempotency Check → Database Commit → Acknowledgement → Local State Update`

Contoh payload:

``` ts
interface SyncOperation {
  operationId: string;
  organizationId: string;
  entityType: string;
  entityId: string;
  operation: "create" | "update";
  baseVersion?: number;
  payload: unknown;
  createdAt: string;
  deviceId: string;
  status: "pending" | "syncing" | "synced" | "conflict" | "failed";
}
```

## 15.5 Conflict Policy

-   Request ID sama: idempotent; jangan membuat record ganda.
-   Draft belum berubah di server: update dapat diterapkan setelah
    validasi.
-   Draft berubah di server: tampilkan conflict resolution.
-   Permission dicabut: reject dan beri pesan.
-   Period ditutup: reject transaksi untuk periode tersebut.
-   Master reference tidak valid: reject dan minta perbaikan.
-   Posted/approved transaction: tidak boleh Last Write Wins.
-   Konflik nilai uang harus ditinjau; jangan otomatis menggabungkan
    nominal.

## 15.6 Local Data Security

-   Cache hanya data minimum yang diperlukan.
-   Pisahkan cache per user dan organization.
-   Hapus/invalidasi cache sensitif saat logout atau permission revoke
    diketahui.
-   Jangan simpan access token atau secret di IndexedDB secara tidak
    aman.
-   Pertimbangkan device-level encryption dan remote session revocation
    untuk tier enterprise.
-   Attachment offline harus memiliki batas ukuran, tipe file, dan
    lifecycle.

------------------------------------------------------------------------

# 16. Security, Privacy & Governance

## 16.1 Authentication

-   Supabase Auth.
-   MFA untuk privileged roles.
-   Session expiry dan revocation.
-   Secure recovery flow.
-   Login monitoring dan rate limiting.

## 16.2 Authorization

-   RBAC + permission granularity.
-   RLS pada seluruh tabel tenant.
-   Server-side authorization untuk Edge Functions.
-   Tenant scope tidak boleh ditentukan hanya dari payload client.
-   Semua API harus memverifikasi user, organization membership, role,
    permission, dan resource scope.

## 16.3 Data Protection

-   TLS in transit.
-   Encryption at rest melalui platform/provider.
-   Private storage bucket.
-   Signed URL dengan expiry.
-   Secret manager untuk API keys.
-   Jangan gunakan service role key di frontend.
-   Public/publishable key boleh berada di client hanya karena didesain
    untuk itu; RLS wajib benar.
-   Data minimization untuk AI dan third-party integrations.
-   Retention policy dan secure deletion sesuai kewajiban organisasi.

## 16.4 Audit

Audit untuk: - Login/security events yang relevan. - User/role
changes. - Master data changes. - Transaction
create/update/submit/approve/post/void. - Formula changes. -
Budget/forecast approval. - Period lock/unlock. - API credential
rotation. - Data export. - AI analysis and approval. - Integration
configuration.

Audit log harus append-only dari perspektif aplikasi; akses
administratif database tetap harus dikendalikan dan diaudit.

## 16.5 Financial Governance

-   Period close checklist.
-   Period lock.
-   Reversal/adjustment.
-   Formula approval.
-   Standard cost effective date.
-   FX rate source.
-   Budget freeze.
-   Forecast version.
-   Reconciliation sign-off.
-   Materiality threshold.
-   Approval matrix.
-   Evidence attachment.

## 16.6 Backup & Recovery

-   Tentukan RPO dan RTO per tier.
-   Gunakan backup sesuai plan/provider.
-   Uji restore secara berkala.
-   Backup bukan pengganti disaster recovery plan.
-   Dokumentasikan incident response dan data breach procedure.
-   Untuk enterprise, evaluasi PITR, cross-region recovery, retention,
    dan contractual SLA.

------------------------------------------------------------------------

# 17. Integration & API Design

## 17.1 Integration Principles

-   API versioning.
-   Idempotency key.
-   Pagination.
-   Rate limiting.
-   Retry with exponential backoff.
-   Dead-letter queue.
-   Webhook signature verification.
-   Timestamp and timezone normalization.
-   External ID mapping.
-   Request/response logging dengan masking.
-   Schema validation.
-   Per-tenant integration credential.

## 17.2 Integrasi yang Diprioritaskan

-   ERP / accounting software
-   POS
-   E-commerce
-   Inventory / warehouse
-   Procurement
-   Payroll / HRIS
-   Bank statement feed
-   CRM
-   Production / MES
-   Logistics / TMS
-   Spreadsheet import
-   Economic data provider
-   AI provider

Konektor spesifik dipilih setelah discovery kebutuhan, ketersediaan API,
lisensi, dan biaya.

## 17.3 Contoh API Resource

-   `POST /v1/transactions/import`
-   `GET /v1/transactions`
-   `POST /v1/transactions`
-   `POST /v1/transactions/{id}/submit`
-   `POST /v1/transactions/{id}/approve`
-   `POST /v1/transactions/{id}/post`
-   `POST /v1/costing-runs`
-   `GET /v1/costing-runs/{id}`
-   `POST /v1/allocation-runs`
-   `POST /v1/budget-versions`
-   `POST /v1/forecast-runs`
-   `POST /v1/scenarios/{id}/run`
-   `POST /v1/ai/analysis`
-   `GET /v1/reports/{id}`

API final harus memiliki OpenAPI specification, error schema,
authentication scheme, permission matrix, dan rate-limit policy.

------------------------------------------------------------------------

# 18. System Architecture

## 18.1 Logical Architecture

``` text
[ Web / PWA Client ]
  ├─ React + TypeScript
  ├─ UI / Design System
  ├─ Query & State Layer
  ├─ IndexedDB Cache
  ├─ Offline Outbox / Sync Worker
  └─ Supabase Client (publishable key only)
             |
             v
[ API / Server-side Boundary ]
  ├─ Supabase Edge Functions
  ├─ AuthZ & Tenant Context
  ├─ Validation & Idempotency
  ├─ AI Provider Adapter
  ├─ External API Adapter
  └─ Scheduled Jobs
             |
             v
[ Supabase Platform ]
  ├─ PostgreSQL
  ├─ Auth
  ├─ Storage (private buckets)
  ├─ RLS Policies
  └─ Realtime (only where justified)
             |
             v
[ Calculation & Intelligence Domain ]
  ├─ Formula Registry
  ├─ Costing Engine
  ├─ Allocation Engine
  ├─ P&L / KPI Engine
  ├─ Budget / Forecast Engine
  ├─ Scenario Engine
  └─ AI Context & Evidence Layer
             |
             v
[ External Systems ]
  ├─ ERP / POS / HRIS / Inventory
  ├─ Economic Data Sources
  └─ LLM Provider
```

## 18.2 Recommended Stack

  Layer           Recommendation
  --------------- -------------------------------------------
  Frontend        React, TypeScript, Vite
  UI              Tailwind CSS + component system
  Charts          Library with accessible responsive charts
  Data fetching   TanStack Query or equivalent
  Forms           React Hook Form + schema validation
  Validation      Zod or equivalent
  PWA             Vite PWA plugin / Workbox
  Offline DB      IndexedDB via Dexie or equivalent
  Backend         Supabase Edge Functions
  Database        Supabase PostgreSQL
  Auth            Supabase Auth
  Storage         Supabase Storage private buckets
  Hosting         Vercel or equivalent
  Tests           Vitest, Testing Library, Playwright
  Monitoring      Error monitoring + logs + metrics
  Decimal         decimal.js or equivalent
  API contract    OpenAPI
  CI/CD           GitHub Actions + hosting integration

Pilihan library adalah rekomendasi awal; evaluasi kompatibilitas versi,
maintenance, lisensi, security advisory, dan kebutuhan produk sebelum
mengunci dependency.

## 18.3 Frontend Domain Structure

``` text
src/
  app/
  routes/
  components/
    ui/
    charts/
    tables/
    forms/
    layout/
  features/
    organization/
    iam/
    master-data/
    ingestion/
    transactions/
    cost-accounting/
    allocations/
    management-pnl/
    budgeting/
    forecasting/
    scenarios/
    kpi/
    external-intelligence/
    ai-analyst/
    reports/
    audit/
    offline/
  domain/
    money/
    currency/
    periods/
    formulas/
    permissions/
  services/
    supabase/
    api/
    sync/
    ai/
  hooks/
  lib/
  types/
  tests/
```

## 18.4 Backend/Function Structure

``` text
supabase/
  migrations/
  functions/
    transaction-ingest/
    transaction-workflow/
    calculation-run/
    costing-run/
    allocation-run/
    budget-workflow/
    forecast-run/
    scenario-run/
    ai-analysis/
    external-data-ingest/
    report-export/
    sync-operations/
    scheduled-alerts/
```

Setiap function harus kecil, terukur, memiliki schema validation,
authorization, structured logging, timeout/retry policy, dan test.

------------------------------------------------------------------------

# 19. Testing & Quality Assurance

## 19.1 Test Pyramid

### Unit

-   Formula revenue/cost/profit.
-   FX conversion.
-   Cost allocation.
-   Variance.
-   Decimal precision.
-   Validation rules.
-   Permission helpers.
-   Conflict resolution.

### Integration

-   Supabase database.
-   RLS policies.
-   Edge Functions.
-   File ingestion.
-   Calculation run.
-   Audit event.
-   API connectors.
-   AI schema validation.

### End-to-End

-   Onboarding tenant.
-   Create master data.
-   Import transaction.
-   Approve/post.
-   Cost allocation.
-   Management P&L.
-   Budget vs actual.
-   Offline create and sync.
-   AI analysis with evidence.
-   Export report.

### Performance & Security

-   Load test query/report.
-   Concurrency.
-   RLS isolation.
-   API rate limits.
-   Dependency scanning.
-   Secret scanning.
-   XSS/CSRF/CSP review.
-   Upload validation.
-   Backup restore test.

## 19.2 Formula Test Cases

Setiap formula minimal memiliki: - Normal case. - Zero denominator. -
Negative values. - Missing input. - Boundary value. - Currency
mismatch. - Rounding case. - Historical effective-date case.

Contoh unit test:

``` ts
import { describe, expect, it } from "vitest";
import Decimal from "decimal.js";

function grossProfit(revenue: string, cogs: string): Decimal {
  return new Decimal(revenue).minus(cogs);
}

describe("grossProfit", () => {
  it("calculates gross profit exactly", () => {
    expect(grossProfit("100000.25", "60000.10").toFixed(2))
      .toBe("40000.15");
  });
});
```

## 19.3 Reconciliation Tests

-   Sum transaction lines = transaction header total (sesuai sign
    convention).
-   Cost pool = allocated + unallocated.
-   Sum segment revenue = consolidated revenue (dengan eliminasi jika
    berlaku).
-   Sum budget lines = budget total.
-   FX converted total dapat ditelusuri ke rate set.
-   Posted transaction tidak berubah tanpa reversal.
-   Calculation run dengan input/version sama menghasilkan output yang
    sama.
-   Offline operation tidak menghasilkan duplicate.
-   Scenario run tidak memodifikasi actual.
-   AI evidence mengarah ke snapshot yang benar.

## 19.4 Release Gates

Rilis tidak boleh dilakukan jika: - Ada critical/high security issue
yang belum diterima secara formal. - RLS tenant isolation gagal. -
Formula keuangan inti gagal test. - Allocation tidak balance tanpa
penjelasan. - Posted transaction dapat diubah langsung. - Offline sync
menghasilkan duplikasi. - Decimal precision tidak konsisten. - AI
mengarang evidence/angka dalam test. - Backup restore belum diuji sesuai
tier. - Tidak ada audit trail untuk perubahan kritikal.

------------------------------------------------------------------------

# 20. Roadmap Implementasi

Estimasi baseline: **23--27 minggu** untuk tim berpengalaman 3--5 orang
dengan scope dan keputusan yang relatif stabil. Durasi dapat berubah
berdasarkan integrasi, kualitas data, approval complexity, dan security
requirement.

## Phase 0 --- Discovery & Architecture (Minggu 1--2)

-   Validasi personas dan workflows.
-   Finalisasi domain glossary.
-   Finalisasi COA mapping approach.
-   Data source inventory.
-   Security threat model.
-   UX information architecture.
-   Architecture decision records.
-   Acceptance criteria.

Deliverable: product scope, PRD baseline, architecture, backlog, risk
register.

## Phase 1 --- Foundation (Minggu 3--4)

-   Repo dan CI/CD.
-   Supabase project environments.
-   Auth.
-   Tenant model.
-   Membership and RBAC.
-   RLS baseline.
-   Audit foundation.
-   UI shell and design system.

Deliverable: secure multi-tenant application shell.

## Phase 2 --- Master Data & Ingestion (Minggu 5--7)

-   Organization structure.
-   COA and cost center.
-   Products/vendors/customers.
-   Manual input.
-   CSV/XLSX import.
-   Validation preview.
-   Ingestion log.

Deliverable: data entry and ingestion workflow.

## Phase 3 --- Transaction Core (Minggu 8--9)

-   Transaction header/lines.
-   Workflow status.
-   Approval.
-   Posting control.
-   Period validation.
-   Audit trail.
-   Attachments.

Deliverable: controlled transaction lifecycle.

## Phase 4 --- Cost Engine (Minggu 10--12)

-   Cost classification.
-   Cost pool.
-   Drivers.
-   Allocation.
-   Actual costing.
-   Unit cost.
-   Reconciliation.
-   Calculation run/versioning.

Deliverable: cost accounting MVP.

## Phase 5 --- Financial Intelligence (Minggu 13--14)

-   Management P&L.
-   Contribution margin.
-   Profitability.
-   Cash/working capital metrics.
-   KPI dictionary.
-   Drill-down.

Deliverable: core management dashboard.

## Phase 6 --- Planning & Control (Minggu 15--17)

-   Budget.
-   Budget version/approval.
-   Actual vs budget.
-   Forecast.
-   Variance.
-   Scenario simulation.

Deliverable: planning and control suite.

## Phase 7 --- Industry Templates (Minggu 18)

-   Template schema.
-   First templates.
-   Mapping wizard.
-   Template versioning.

Deliverable: configurable industry starter kits.

## Phase 8 --- Offline Hybrid (Minggu 19--20)

-   IndexedDB.
-   Outbox.
-   Sync worker.
-   Idempotency.
-   Conflict resolution.
-   Offline UX and security.

Deliverable: offline draft and sync.

## Phase 9 --- External Intelligence & AI (Minggu 21--23)

-   External source adapters.
-   Exposure mapping.
-   Impact model.
-   AI context builder.
-   AI structured response.
-   Evidence validation.
-   Human review.

Deliverable: grounded AI and external intelligence beta.

## Phase 10 --- Hardening & Release (Minggu 24--27)

-   QA regression.
-   Load testing.
-   Security review.
-   Backup/restore.
-   Monitoring/alerts.
-   Documentation.
-   Pilot rollout.
-   Production release.

Deliverable: production candidate and release sign-off.

## 20.1 Sprint Delivery Discipline

Setiap sprint harus menghasilkan: - Working software. - Migration dan
rollback plan. - RLS policy. - TypeScript types. - Unit/integration
tests. - UI states (loading, empty, error, success). - Audit behavior. -
Documentation. - Acceptance demo. - Known issues and risk update.

------------------------------------------------------------------------

# 21. Deployment & DevOps

## 21.1 Environments

Minimal: - Local development - Staging - Production

Sebaiknya staging dan production menggunakan Supabase project terpisah.
Jangan menguji migration berisiko langsung pada production.

## 21.2 GitHub → Vercel → Supabase

1.  Buat repository GitHub.
2.  Siapkan React + TypeScript + Vite.
3.  Buat Supabase project untuk dev/staging/prod.
4.  Simpan migration dalam repo.
5.  Terapkan RLS dan storage policies.
6.  Deploy Edge Functions.
7.  Hubungkan repository ke Vercel.
8.  Atur build command `npm run build`.
9.  Atur output directory `dist`.
10. Konfigurasi environment variables per environment.
11. Jalankan smoke test.
12. Aktifkan domain dan HTTPS.
13. Monitor error, performance, dan usage.

## 21.3 Environment Variables

Contoh:

``` env
VITE_SUPABASE_URL=
VITE_SUPABASE_PUBLISHABLE_KEY=
```

Server-side secrets (contoh):

``` env
SUPABASE_SERVICE_ROLE_KEY=
AI_PROVIDER_API_KEY=
EXTERNAL_DATA_API_KEY=
WEBHOOK_SIGNING_SECRET=
```

Aturan: - `VITE_` hanya untuk nilai yang memang boleh diekspos ke
browser. - Jangan pernah menaruh service role key, AI key, atau external
API secret pada frontend. - Gunakan platform secret store/Edge Function
secrets. - Rotate secret jika terekspos.

## 21.4 Supabase CLI Workflow

Contoh alur:

``` bash
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase migration new foundation
supabase db push
supabase functions deploy transaction-ingest
```

Perintah dan opsi harus diverifikasi terhadap versi Supabase CLI yang
digunakan.

## 21.5 PWA

-   Web app manifest.
-   Service worker.
-   Cache static assets.
-   IndexedDB untuk offline draft.
-   Update strategy yang tidak memutus transaksi aktif.
-   Clear sensitive local cache on logout.
-   Jangan cache response finansial private menggunakan public/shared
    cache.
-   Hindari menyimpan data tenant lintas akun di cache bersama.

## 21.6 Hosting & Cost Considerations

-   Vercel Hobby ditujukan untuk penggunaan personal/non-komersial
    menurut ketentuan plan; evaluasi plan komersial sebelum menjalankan
    produk bisnis.
-   Supabase Free berguna untuk prototyping, tetapi batas storage,
    database, egress, inactivity, backup, dan resource perlu diperiksa
    sebelum production.
-   Enterprise workload perlu memperhitungkan compute, database,
    backup/PITR, storage, egress, monitoring, AI usage, API provider,
    dan support.
-   Jangan menjanjikan sistem enterprise production dapat berjalan
    sepenuhnya gratis.
-   Harga dan batas layanan berubah; verifikasi pricing dan terms vendor
    sebelum pembelian/deployment.

------------------------------------------------------------------------

# 22. Monitoring, Alerts & Operations

## 22.1 Technical Monitoring

-   Frontend errors.
-   API latency and error rate.
-   Database CPU/connection/query performance.
-   Auth failures.
-   Storage usage.
-   Sync backlog and failure.
-   Calculation queue duration.
-   Calculation failure rate.
-   AI latency, token usage, cost, schema failure.
-   External API freshness and failure.
-   Scheduled job status.
-   Security events.

## 22.2 Business Alerts

-   Budget overspend.
-   Revenue decline.
-   Gross margin deterioration.
-   Contribution margin deterioration.
-   Negative EBIT/EBITDA (jika data lengkap).
-   Low cash / liquidity threshold.
-   Inventory days increase.
-   DSO increase.
-   Vendor price increase.
-   Cost per unit increase.
-   FX exposure threshold.
-   Forecast shortfall.
-   High unallocated cost.
-   Cost pool reconciliation failure.
-   Unusual transaction pattern.

Setiap alert harus memiliki severity, threshold, owner, frequency,
suppression/deduplication, acknowledgement, dan resolution status.

## 22.3 Scheduled Jobs

-   Daily: ingestion health, sync retry, alerts, data freshness.
-   Weekly: KPI summary, variance review, exposure refresh.
-   Monthly: period close checklist, costing run, management report.
-   Quarterly: formula/template review, access review, risk review.
-   Ad hoc: recalculation, scenario, report generation.

Scheduled jobs harus idempotent dan menghasilkan execution log.

------------------------------------------------------------------------

# 23. Risks, Assumptions & Dependencies

## 23.1 Risiko

  -----------------------------------------------------------------------
  Risiko                  Dampak                  Mitigasi
  ----------------------- ----------------------- -----------------------
  Data sumber tidak       Salah costing dan       Validation, mapping,
  konsisten               laporan                 data quality score

  COA mapping buruk       P&L tidak akurat        Mapping workshop dan
                                                  approval

  Cost driver tidak       Allocation bias         Driver governance dan
  tersedia                                        unallocated disclosure

  RLS salah               Kebocoran tenant        Policy tests dan
                                                  security review

  Offline conflict        Data ganda/kehilangan   Idempotency, version
                          perubahan               check, server authority

  AI hallucination        Keputusan salah         Evidence grounding,
                                                  schema validation,
                                                  human review

  FX rate salah           Nilai pelaporan salah   Rate source, rate type,
                                                  versioning

  Formula berubah         Historis tidak          Formula versioning dan
                          konsisten               recalculation control

  Integrasi API gagal     Data stale              Retry, monitoring,
                                                  fallback manual

  Scope terlalu luas      Keterlambatan           Phased delivery dan MVP
                                                  boundary

  Biaya cloud meningkat   Margin produk turun     Usage monitoring dan
                                                  tiering

  Backup tidak memadai    Kehilangan data         RPO/RTO, restore test
  -----------------------------------------------------------------------

## 23.2 Asumsi

-   Organisasi memiliki data transaksi minimum.
-   Pengguna bersedia mengelola master data dan mapping.
-   API eksternal tersedia atau file/manual fallback diterima.
-   Kebijakan akuntansi biaya disepakati per organisasi.
-   AI provider dapat diakses dari server-side environment.
-   Ketersediaan dan kualitas data makro bervariasi menurut sumber.

## 23.3 Dependencies

-   Supabase project dan plan yang sesuai.
-   Hosting provider.
-   Domain/DNS.
-   AI provider.
-   External data providers.
-   Business owner untuk definisi KPI dan costing.
-   Finance owner untuk COA mapping.
-   Security owner untuk policy.
-   QA environment dan representative test data.

------------------------------------------------------------------------

# 24. Acceptance Criteria Produk

## 24.1 Foundation

-   Tenant dapat dibuat.
-   User dapat menjadi anggota tenant.
-   User tenant A tidak dapat membaca data tenant B.
-   Role/permission diuji.
-   Audit log merekam perubahan kritikal.

## 24.2 Transaction

-   Input manual dan import bekerja.
-   Validasi error/warning jelas.
-   Duplicate ingestion ditolak atau di-idempotent-kan.
-   Workflow status berjalan.
-   Posted transaction immutable.
-   Reversal/adjustment dapat ditelusuri.

## 24.3 Costing

-   Direct/indirect dan fixed/variable dapat diklasifikasi.
-   Unit cost dihitung.
-   Cost pool dan driver dapat dibuat.
-   Allocation run dapat direproduksi.
-   Pool reconciliation tersedia.
-   Unallocated balance ditampilkan.

## 24.4 Financial

-   Management P&L menampilkan komponen yang datanya tersedia.
-   Formula dan mapping terlihat.
-   Actual vs budget dapat ditelusuri.
-   Currency dan rate jelas.
-   Data completeness warning tersedia.

## 24.5 Planning

-   Budget version dibuat dan disetujui.
-   Forecast tidak menimpa actual.
-   Scenario terisolasi dari actual.
-   Variance nominal dan persentase ditampilkan secara benar.

## 24.6 Offline

-   Draft dapat dibuat tanpa koneksi.
-   Outbox menunjukkan status.
-   Sync tidak membuat duplikasi.
-   Konflik ditangani secara eksplisit.
-   Permission dan period divalidasi server-side.

## 24.7 AI

-   AI menggunakan snapshot yang diizinkan.
-   Evidence mengarah ke data yang benar.
-   AI mengungkap data gap.
-   AI tidak melakukan posting/approval.
-   Output terstruktur dan dapat diaudit.

## 24.8 Production

-   Monitoring aktif.
-   Backup dan restore tervalidasi.
-   Domain/HTTPS aktif.
-   Critical security issue ditutup atau memiliki risk acceptance resmi.
-   Dokumentasi operasi dan incident response tersedia.

------------------------------------------------------------------------

# 25. Definition of Done (DoD)

Sebuah fitur dinyatakan selesai jika: 1. User story dan acceptance
criteria terpenuhi. 2. UI responsive dan memiliki
loading/empty/error/success states. 3. Authorization dan RLS diuji. 4.
Migration tersedia dan dapat dijalankan di environment bersih. 5. Input
validation dilakukan di client dan server. 6. Audit event tersedia jika
fitur mengubah data kritikal. 7. Unit/integration/E2E tests relevan
lulus. 8. Error handling dan observability tersedia. 9. Dokumentasi
API/domain diperbarui. 10. Tidak ada secret di source code/client
bundle. 11. Accessibility dasar diperiksa. 12. Demo dan sign-off product
owner tersedia.

------------------------------------------------------------------------

# 26. Glossary

  -----------------------------------------------------------------------
  Istilah                             Definisi
  ----------------------------------- -----------------------------------
  Actual Cost                         Biaya aktual yang terjadi

  Standard Cost                       Biaya standar yang ditetapkan

  Direct Cost                         Biaya yang dapat ditelusuri
                                      langsung ke cost object

  Indirect Cost                       Biaya yang perlu dialokasikan

  Fixed Cost                          Biaya yang relatif tetap dalam
                                      relevant range

  Variable Cost                       Biaya yang berubah mengikuti
                                      activity driver

  Cost Pool                           Kumpulan biaya yang akan
                                      dialokasikan

  Cost Driver                         Faktor penyebab/penggerak biaya

  Cost Object                         Produk, layanan, proyek, pelanggan,
                                      atau objek biaya lain

  ABC                                 Activity-Based Costing

  Unit Economics                      Pendapatan dan biaya per unit/objek

  Contribution Margin                 Revenue dikurangi variable cost

  BEP                                 Break-even point

  Variance                            Selisih actual terhadap
                                      budget/standard

  RLS                                 Row Level Security

  Tenant                              Batas organisasi pelanggan dalam
                                      sistem multi-tenant

  Idempotency                         Operasi berulang dengan request
                                      yang sama tidak menghasilkan
                                      duplikasi

  Snapshot                            Rekaman kondisi input/output pada
                                      waktu tertentu

  RPO                                 Recovery Point Objective

  RTO                                 Recovery Time Objective

  PWA                                 Progressive Web App

  FP&A                                Financial Planning & Analysis

  GL                                  General Ledger

  COA                                 Chart of Accounts
  -----------------------------------------------------------------------

------------------------------------------------------------------------

# 27. Rekomendasi Tahapan Implementasi Prioritas

Walaupun visi produk bersifat enterprise, pembangunan sebaiknya
dilakukan bertahap agar core financial integrity terbukti sebelum AI dan
external intelligence diperluas.

## Release 1 --- Financial & Costing Foundation

-   Tenant/RBAC/RLS
-   Master data
-   Manual + CSV/XLSX ingestion
-   Transaction lifecycle
-   Cost classification
-   Cost pool dan allocation dasar
-   Unit cost
-   Management P&L
-   Audit

## Release 2 --- Planning & Performance

-   KPI dictionary
-   Budget
-   Actual vs budget
-   Forecast
-   Variance
-   Department scorecard
-   Reports/export

## Release 3 --- Enterprise Cost Intelligence

-   Standard costing
-   Job/process costing
-   ABC
-   Multi-stage allocation
-   Multi-entity consolidation
-   Advanced workflow
-   Offline hybrid
-   API integrations

## Release 4 --- AI & External Intelligence

-   AI analyst
-   Evidence layer
-   Macro/industry data
-   Exposure mapping
-   Impact scoring
-   Scenario/Monte Carlo
-   Executive narrative and action tracking

**Prinsip prioritas:** bangun data integrity dan calculation engine
terlebih dahulu. AI, dashboard canggih, dan macro intelligence hanya
bernilai jika angka sumber dan formula dapat dipercaya.

------------------------------------------------------------------------

# 28. Final Product Statement

Cost Intelligence OS harus dibangun sebagai platform **cost accounting
dan management intelligence** yang dapat digunakan dari skala usaha
berkembang hingga enterprise. Produk harus menggabungkan transaction
control, cost classification, costing, allocation, unit economics,
management P&L, budget, forecast, variance, scenario, external
intelligence, dan AI analyst dalam satu sistem yang aman, dapat diaudit,
multi-currency, serta mampu bekerja secara hybrid offline.

Kualitas produk tidak diukur dari banyaknya chart atau banyaknya fitur
AI, melainkan dari lima hal:

1.  **Accuracy** --- angka benar dan dapat direkonsiliasi.
2.  **Traceability** --- setiap angka dapat ditelusuri ke sumber dan
    formula.
3.  **Control** --- akses, approval, period, dan perubahan terkelola.
4.  **Insight** --- analisis menjelaskan driver dan dampak, bukan hanya
    menampilkan angka.
5.  **Actionability** --- insight berujung pada keputusan, owner, dan
    pengukuran hasil.

Dokumen ini merupakan baseline referensi produk dan implementasi.
Sebelum production, tim wajib melengkapi detail DDL seluruh domain,
permission matrix final, OpenAPI specification, formula test catalogue,
data migration plan, threat model, RPO/RTO, dan acceptance criteria per
modul berdasarkan kebutuhan organisasi pilot.
