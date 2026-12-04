db = db.getSiblingDB("cracknest");

const scripts = [
  "01_connect_setup.js",
  "02_crud.js",
  "03_bson_types.js",
  "04_schema_design.js",
  "05_validation.js",
  "06_indexes.js",
  "07_explain_performance.js",
  "08_aggregation.js",
  "09_ai_readiness.js"
];

for (const s of scripts) {
  load("database/scripts/" + s);
}
