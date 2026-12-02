/**
 * Data Manager - Unified data access layer for JSON file storage
 * Provides atomic CRUD operations with backup and recovery
 */

const fs = require('fs').promises;
const path = require('path');

// Data file paths
const DATA_DIR = path.join(__dirname, '../data');
const DATA_FILES = {
  users: path.join(DATA_DIR, 'users.json'),
  courses: path.join(DATA_DIR, 'courses.json'),
  signupSheets: path.join(DATA_DIR, 'signupSheets.json'),
  signups: path.join(DATA_DIR, 'signups.json'),
  grades: path.join(DATA_DIR, 'grades.json'),
  auditLog: path.join(DATA_DIR, 'auditLog.json'),
  'app-config': path.join(DATA_DIR, 'app-config.json')  // Application configuration
};

/**
 * Read data from JSON file
 * @param {string} collection - Collection name (users, courses, etc.)
 * @returns {Promise<Array>} Data array
 */
async function readData(collection) {
  try {
    const filePath = DATA_FILES[collection];
    if (!filePath) {
      throw new Error(`Unknown collection: ${collection}`);
    }

    const data = await fs.readFile(filePath, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    if (error.code === 'ENOENT') {
      // File doesn't exist, return empty array
      return [];
    }
    throw error;
  }
}

/**
 * Write data to JSON file with atomic operation
 * @param {string} collection - Collection name
 * @param {Array} data - Data array to write
 * @returns {Promise<void>}
 */
async function writeData(collection, data) {
  try {
    const filePath = DATA_FILES[collection];
    if (!filePath) {
      throw new Error(`Unknown collection: ${collection}`);
    }

    // Create backup before writing
    const backupPath = `${filePath}.backup`;
    try {
      await fs.copyFile(filePath, backupPath);
    } catch (error) {
      // Backup file doesn't exist, ignore
      if (error.code !== 'ENOENT') {
        throw error;
      }
    }

    // Write to temporary file first
    const tempPath = `${filePath}.tmp`;
    await fs.writeFile(tempPath, JSON.stringify(data, null, 2), 'utf8');

    // Atomic rename
    await fs.rename(tempPath, filePath);

    // Remove backup after successful write
    try {
      await fs.unlink(backupPath);
    } catch (error) {
      // Ignore if backup doesn't exist
      if (error.code !== 'ENOENT') {
        console.warn(`Failed to remove backup: ${error.message}`);
      }
    }
  } catch (error) {
    // Try to restore from backup
    const backupPath = `${DATA_FILES[collection]}.backup`;
    try {
      await fs.copyFile(backupPath, DATA_FILES[collection]);
      console.log(`Restored ${collection} from backup`);
    } catch (restoreError) {
      console.error(`Failed to restore ${collection}: ${restoreError.message}`);
    }
    throw error;
  }
}

/**
 * Find single item by ID
 * @param {string} collection - Collection name
 * @param {string} id - Item ID
 * @returns {Promise<Object|null>} Found item or null
 */
async function findById(collection, id) {
  const data = await readData(collection);
  return data.find(item => item.id === id) || null;
}

/**
 * Find items by condition
 * @param {string} collection - Collection name
 * @param {Function} predicate - Filter function
 * @returns {Promise<Array>} Matching items
 */
async function findMany(collection, predicate) {
  const data = await readData(collection);
  return data.filter(predicate);
}

/**
 * Insert new item
 * @param {string} collection - Collection name
 * @param {Object} item - Item to insert
 * @returns {Promise<Object>} Inserted item
 */
async function insertOne(collection, item) {
  const data = await readData(collection);
  
  // Check for duplicate ID
  if (item.id && data.some(existing => existing.id === item.id)) {
    throw new Error(`Item with ID ${item.id} already exists in ${collection}`);
  }

  data.push(item);
  await writeData(collection, data);
  return item;
}

/**
 * Insert multiple items
 * @param {string} collection - Collection name
 * @param {Array} items - Items to insert
 * @returns {Promise<Array>} Inserted items
 */
async function insertMany(collection, items) {
  const data = await readData(collection);
  
  // Check for duplicate IDs
  const existingIds = new Set(data.map(item => item.id));
  for (const item of items) {
    if (item.id && existingIds.has(item.id)) {
      throw new Error(`Item with ID ${item.id} already exists in ${collection}`);
    }
  }

  data.push(...items);
  await writeData(collection, data);
  return items;
}

/**
 * Update item by ID
 * @param {string} collection - Collection name
 * @param {string} id - Item ID
 * @param {Object} updates - Fields to update
 * @returns {Promise<Object|null>} Updated item or null
 */
async function updateById(collection, id, updates) {
  const data = await readData(collection);
  const index = data.findIndex(item => item.id === id);
  
  if (index === -1) {
    return null;
  }

  // Merge updates
  data[index] = { ...data[index], ...updates };
  await writeData(collection, data);
  return data[index];
}

/**
 * Update multiple items by condition
 * @param {string} collection - Collection name
 * @param {Function} predicate - Filter function
 * @param {Object} updates - Fields to update
 * @returns {Promise<number>} Number of updated items
 */
async function updateMany(collection, predicate, updates) {
  const data = await readData(collection);
  let count = 0;

  for (let i = 0; i < data.length; i++) {
    if (predicate(data[i])) {
      data[i] = { ...data[i], ...updates };
      count++;
    }
  }

  if (count > 0) {
    await writeData(collection, data);
  }

  return count;
}

/**
 * Delete item by ID
 * @param {string} collection - Collection name
 * @param {string} id - Item ID
 * @returns {Promise<boolean>} True if deleted
 */
async function deleteById(collection, id) {
  const data = await readData(collection);
  const initialLength = data.length;
  const filtered = data.filter(item => item.id !== id);

  if (filtered.length < initialLength) {
    await writeData(collection, filtered);
    return true;
  }

  return false;
}

/**
 * Delete multiple items by condition
 * @param {string} collection - Collection name
 * @param {Function} predicate - Filter function
 * @returns {Promise<number>} Number of deleted items
 */
async function deleteMany(collection, predicate) {
  const data = await readData(collection);
  const filtered = data.filter(item => !predicate(item));
  const deletedCount = data.length - filtered.length;

  if (deletedCount > 0) {
    await writeData(collection, filtered);
  }

  return deletedCount;
}

/**
 * Count items in collection
 * @param {string} collection - Collection name
 * @param {Function} [predicate] - Optional filter function
 * @returns {Promise<number>} Count
 */
async function count(collection, predicate = null) {
  const data = await readData(collection);
  if (predicate) {
    return data.filter(predicate).length;
  }
  return data.length;
}

/**
 * Clear all data from collection
 * @param {string} collection - Collection name
 * @returns {Promise<void>}
 */
async function clear(collection) {
  await writeData(collection, []);
}

/**
 * Add audit log entry
 * @param {Object} logEntry - Log entry object
 * @returns {Promise<Object>} Inserted log entry
 */
async function addAuditLog(logEntry) {
  const entry = {
    id: `log_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
    timestamp: new Date().toISOString(),
    ...logEntry
  };
  return await insertOne('auditLog', entry);
}

// Export all functions
module.exports = {
  // Basic CRUD
  readData,
  writeData,
  
  // Query operations
  findById,
  findMany,
  
  // Insert operations
  insertOne,
  insertMany,
  
  // Update operations
  updateById,
  updateMany,
  
  // Delete operations
  deleteById,
  deleteMany,
  
  // Utility operations
  count,
  clear,
  
  // Audit log
  addAuditLog,
  
  // Constants
  DATA_FILES
};
