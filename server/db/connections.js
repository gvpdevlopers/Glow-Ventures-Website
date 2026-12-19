const mongoose = require("mongoose");
const { getModule } = require("../modules/registry");

// One database connection per module. A module whose MONGODB_URI_<KEY> setting
// is missing, or equal to the core's, uses the core connection. Connections open
// on first use, so a module that is never used never connects.

const coreUri = () => process.env.MONGODB_URI_CORE || process.env.MONGO_URI || "";

const moduleUri = (key) => {
  const module = getModule(key);
  if (!module) throw new Error(`Unknown module: ${key}`);
  return (module.dbEnv && process.env[module.dbEnv]) || coreUri();
};

const ownsDatabase = (key) => moduleUri(key) !== coreUri();

const cache = new Map();

/** The mongoose connection a module's models must be registered on. */
const getModuleConnection = (key) => {
  if (!ownsDatabase(key)) return mongoose.connection;
  if (!cache.has(key)) {
    const connection = mongoose.createConnection(moduleUri(key), { maxPoolSize: 5 });
    connection.on("error", (error) => console.error(`MongoDB (${key}) error:`, error.message));
    cache.set(key, connection);
  }
  return cache.get(key);
};

const FREE_TIER_LIMIT_MB = 512;

/**
 * Storage use of a module's database, for the admin Modules screen.
 * Atlas free clusters count data plus indexes against the limit.
 */
const getDatabaseUsage = async (key) => {
  const connection = getModuleConnection(key);
  if (connection.readyState !== 1) await connection.asPromise();
  const stats = await connection.db.stats();
  const usedBytes = Number(stats.dataSize || 0) + Number(stats.indexSize || 0);
  const limitBytes = Number(process.env.HUB_DB_LIMIT_MB || FREE_TIER_LIMIT_MB) * 1024 * 1024;
  return {
    database: connection.db.databaseName,
    sharedWithCore: !ownsDatabase(key),
    usedBytes,
    limitBytes,
    usedPercent: limitBytes > 0 ? Math.round((usedBytes / limitBytes) * 1000) / 10 : null,
  };
};

module.exports = { coreUri, moduleUri, ownsDatabase, getModuleConnection, getDatabaseUsage };
