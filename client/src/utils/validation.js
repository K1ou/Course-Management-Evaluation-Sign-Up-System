// Frontend Validation Rules - MUST match backend exactly
// Source: server/utils/validation.js

export const ValidationRules = {
  // Number ranges (MUST match backend)
  termCode: { min: 1, max: 9999, default: 1 },
  section: { min: 1, max: 99, default: 1 },
  slotDuration: { min: 1, max: 240, default: 30 },
  numSlots: { min: 1, max: 99, default: 1 },
  maxMembers: { min: 1, max: 99, default: 1 },

  // Text patterns (MUST match backend)
  assignmentName: /^[A-Za-z0-9\s\-_:,\.!?]{1,100}$/,

  // Error messages
  messages: {
    termCode: 'Term code must be between 1 and 9999',
    section: 'Section must be between 1 and 99',
    assignmentName: 'Assignment name must be 1-100 characters (alphanumeric with basic punctuation)',
    slotDuration: 'Slot duration must be between 1 and 240 minutes',
    numSlots: 'Number of slots must be between 1 and 99',
    maxMembers: 'Max members must be between 1 and 99',
    required: (field) => `${field} is required`,
    invalidDate: 'Invalid date format',
  },
};

/**
 * Validate signup sheet data
 * @param {Object} data - { termCode, section, assignmentName, notBefore, notAfter }
 * @returns {Object} { isValid, errors }
 */
export function validateSignupSheet(data) {
  const errors = [];

  // Validate termCode (REQUIRED)
  if (!data.termCode || data.termCode === '') {
    errors.push(ValidationRules.messages.required('Term code'));
  } else {
    const termCodeNum = parseInt(data.termCode);
    if (
      isNaN(termCodeNum) ||
      termCodeNum < ValidationRules.termCode.min ||
      termCodeNum > ValidationRules.termCode.max
    ) {
      errors.push(ValidationRules.messages.termCode);
    }
  }

  // Validate section (OPTIONAL, defaults to 1)
  if (data.section && data.section !== '') {
    const sectionNum = parseInt(data.section);
    if (
      isNaN(sectionNum) ||
      sectionNum < ValidationRules.section.min ||
      sectionNum > ValidationRules.section.max
    ) {
      errors.push(ValidationRules.messages.section);
    }
  }

  // Validate assignmentName (REQUIRED)
  if (!data.assignmentName || data.assignmentName.trim() === '') {
    errors.push(ValidationRules.messages.required('Assignment name'));
  } else if (!ValidationRules.assignmentName.test(data.assignmentName)) {
    errors.push(ValidationRules.messages.assignmentName);
  }

  // Validate notBefore (OPTIONAL)
  if (data.notBefore) {
    const date = new Date(data.notBefore);
    if (isNaN(date.getTime())) {
      errors.push(ValidationRules.messages.invalidDate + ' (notBefore)');
    }
  }

  // Validate notAfter (OPTIONAL)
  if (data.notAfter) {
    const date = new Date(data.notAfter);
    if (isNaN(date.getTime())) {
      errors.push(ValidationRules.messages.invalidDate + ' (notAfter)');
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Validate slot data
 * @param {Object} data - { start, slotDuration, numSlots, maxMembers }
 * @returns {Object} { isValid, errors }
 */
export function validateSlot(data) {
  const errors = [];

  // Validate start (REQUIRED)
  if (!data.start) {
    errors.push(ValidationRules.messages.required('Start time'));
  } else {
    const date = new Date(data.start);
    if (isNaN(date.getTime())) {
      errors.push(ValidationRules.messages.invalidDate + ' (start time)');
    }
  }

  // Validate slotDuration (REQUIRED)
  if (!data.slotDuration || data.slotDuration === '') {
    errors.push(ValidationRules.messages.required('Slot duration'));
  } else {
    const duration = parseInt(data.slotDuration);
    if (
      isNaN(duration) ||
      duration < ValidationRules.slotDuration.min ||
      duration > ValidationRules.slotDuration.max
    ) {
      errors.push(ValidationRules.messages.slotDuration);
    }
  }

  // Validate numSlots (REQUIRED)
  if (!data.numSlots || data.numSlots === '') {
    errors.push(ValidationRules.messages.required('Number of slots'));
  } else {
    const num = parseInt(data.numSlots);
    if (isNaN(num) || num < ValidationRules.numSlots.min || num > ValidationRules.numSlots.max) {
      errors.push(ValidationRules.messages.numSlots);
    }
  }

  // Validate maxMembers (REQUIRED)
  if (!data.maxMembers || data.maxMembers === '') {
    errors.push(ValidationRules.messages.required('Max members'));
  } else {
    const max = parseInt(data.maxMembers);
    if (isNaN(max) || max < ValidationRules.maxMembers.min || max > ValidationRules.maxMembers.max) {
      errors.push(ValidationRules.messages.maxMembers);
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Validate slot update data (all fields optional)
 * @param {Object} data - { start?, slotDuration?, maxMembers? }
 * @returns {Object} { isValid, errors }
 */
export function validateSlotUpdate(data) {
  const errors = [];

  // At least one field must be provided
  if (!data.start && !data.slotDuration && !data.maxMembers) {
    errors.push('At least one field (start time, duration, or max members) must be provided');
    return { isValid: false, errors };
  }

  // Validate start (OPTIONAL)
  if (data.start) {
    const date = new Date(data.start);
    if (isNaN(date.getTime())) {
      errors.push(ValidationRules.messages.invalidDate + ' (start time)');
    }
  }

  // Validate slotDuration (OPTIONAL)
  if (data.slotDuration && data.slotDuration !== '') {
    const duration = parseInt(data.slotDuration);
    if (
      isNaN(duration) ||
      duration < ValidationRules.slotDuration.min ||
      duration > ValidationRules.slotDuration.max
    ) {
      errors.push(ValidationRules.messages.slotDuration);
    }
  }

  // Validate maxMembers (OPTIONAL)
  if (data.maxMembers && data.maxMembers !== '') {
    const max = parseInt(data.maxMembers);
    if (isNaN(max) || max < ValidationRules.maxMembers.min || max > ValidationRules.maxMembers.max) {
      errors.push(ValidationRules.messages.maxMembers);
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}
