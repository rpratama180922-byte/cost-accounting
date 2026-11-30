# COST_ACCOUNTING_MODEL.md

## 1. 12-Dimension Cost Classification (`cost_classifications`)
Every cost classification supports: `costCategory`, `directness` (`DIRECT`/`INDIRECT`), `costBehavior` (`FIXED`/`VARIABLE`/`SEMI_VARIABLE`), `controllability`, `productPeriodType` (`PRODUCT`/`PERIOD`), `operatingScope`, `recurrence`, `cashNature`, `expenditureNature` (`CAPITAL`/`REVENUE`), `costCenterCode`, `costObjectCode`, and `industryClassification`.

## 2. Supported Costing & Allocation Methods (`src/core/calculation/costing/costEngine.ts`)
- **Cost Aggregation**: Direct Cost, Manufacturing Overhead, Prime Cost, Conversion Cost, Total Manufacturing Cost, Unit Cost.
- **Cost Behavior**: Fixed + Variable Rate × Activity Volume (explicitly avoids assuming semi-variable split without `fixedComponentRatio` or empirical parameters).
- **Direct Allocation**: Allocates service/overhead pool directly to cost objects with exact residual reconciliation.
- **Step-Down Allocation**: Cascades ordered service pools (`sequence`) without upstream back-allocation.
- **Reciprocal Allocation**: Solves simultaneous linear equations `(I - S) * x = b` via Gaussian elimination in `Decimal` arithmetic; rejects circular self-loops and singular matrices.
- **Activity-Based Costing (ABC)**: Supports extensible activity drivers (`MACHINE_HOURS`, `LABOR_HOURS`, `SETUPS`, `PURCHASE_ORDERS`, `INSPECTIONS`, `DELIVERIES`, `TRANSACTIONS`, `SERVICE_ORDERS`, plus user-defined custom drivers).
- **Job Costing & Process Costing**: Job unit cost; Weighted Average & FIFO process costing with equivalent units, WIP, normal loss, and abnormal loss.
- **Standard vs Actual Costing**: Period-versioned standard costs compared against actual outputs.
