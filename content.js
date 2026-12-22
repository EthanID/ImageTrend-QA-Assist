/**
 * Simulates a realistic user click on a radio button, with fallbacks for
 * custom label-wrapped inputs and framework state trackers (React/Vue/Angular).
 * @param {HTMLInputElement} radio
 * @returns {boolean} True if the radio button is checked afterward
 */
function selectRadioLikeUser(radio) {
  if (!radio || radio.disabled) return false;
  if (radio.checked) return true;

  radio.scrollIntoView({ behavior: "instant", block: "nearest" });
  radio.focus({ preventScroll: true });

  // 1. Native click (toggles state and fires native click, input, and change events)
  radio.click();

  // 2. Fallback: click the linked <label> if the radio input is hidden by custom styling
  if (!radio.checked) {
    const label =
      (radio.id && document.querySelector(`label[for="${CSS.escape(radio.id)}"]`)) ||
      radio.closest("label");
    if (label) {
      label.click();
    }
  }

  // 3. Fallback: invoke the native prototype setter so framework value trackers detect the change
  if (!radio.checked) {
    const nativeSetter = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "checked"
    )?.set;
    nativeSetter?.call(radio, true);
    radio.dispatchEvent(new Event("input", { bubbles: true }));
    radio.dispatchEvent(new Event("change", { bubbles: true }));
  }

  return radio.checked;
}

/**
 * Clicks a sequence of radio buttons by their 1-based position on the page.
 * @param {number[]} positions - 1-based indices (e.g. [2, 4, 5] clicks the 2nd, 4th, and 5th radio buttons)
 * @param {number} [delayMs=10] - Delay in ms between clicks so dynamic forms can update dependent fields
 */
async function clickRadioButtons(positions, delayMs = 10) {
  for (const position of positions) {
    // Re-query each iteration in case earlier clicks dynamically reveal new radio buttons
    const radios = document.querySelectorAll('input[type="radio"]');
    const target = radios[position - 1];

    if (!target) {
      console.warn(`Radio button #${position} not found (total on page: ${radios.length}).`);
      continue;
    }

    selectRadioLikeUser(target);

    if (delayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}

/**
 * Selects an option in a <select> dropdown by 1-based option index, invoking the
 * native prototype setter and dispatching events so frameworks detect the update.
 * @param {HTMLSelectElement} select
 * @param {number} optionPosition - 1-based index of the <option> inside the <select>
 * @returns {boolean} True if the option was selected
 */
function selectDropdownOptionLikeUser(select, optionPosition) {
  if (!select || select.disabled) return false;

  const targetOption = select.options[optionPosition - 1];
  if (!targetOption || targetOption.disabled) {
    console.warn(
      `Option #${optionPosition} not available in dropdown (total options: ${select.options.length}).`
    );
    return false;
  }

  select.scrollIntoView({ behavior: "instant", block: "nearest" });
  select.focus({ preventScroll: true });

  const nativeValueSetter = Object.getOwnPropertyDescriptor(
    HTMLSelectElement.prototype,
    "value"
  )?.set;

  if (nativeValueSetter) {
    nativeValueSetter.call(select, targetOption.value);
  } else {
    select.value = targetOption.value;
  }

  select.selectedIndex = optionPosition - 1;
  select.dispatchEvent(new Event("input", { bubbles: true }));
  select.dispatchEvent(new Event("change", { bubbles: true }));

  return select.selectedIndex === optionPosition - 1;
}

/**
 * Selects options across dropdown menus on the page using 1-based indices.
 * @param {{ dropdown: number, option: number }[]} selections - e.g. [{ dropdown: 1, option: 1 }]
 * @param {number} [delayMs=10] - Delay in ms between selections so dynamic forms can update
 */
async function selectDropdownOptions(selections, delayMs = 10) {
  for (const { dropdown, option } of selections) {
    // Re-query each iteration in case earlier selections dynamically reveal new dropdowns
    const dropdowns = document.querySelectorAll("select");
    const targetSelect = dropdowns[dropdown - 1];

    if (!targetSelect) {
      console.warn(`Dropdown #${dropdown} not found (total on page: ${dropdowns.length}).`);
      continue;
    }

    selectDropdownOptionLikeUser(targetSelect, option);

    if (delayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}

/**
 * Clicks elements on the page matching each CSS selector (or { selector, delayAfterMs } object) in order.
 * @param {(string | { selector: string, delayAfterMs?: number })[]} selectors
 * @param {number} [defaultDelayMs=10]
 */
async function clickElementsBySelector(selectors, defaultDelayMs = 10) {
  for (const item of selectors) {
    const selector = typeof item === "string" ? item : item.selector;
    const waitMs = typeof item === "object" && item.delayAfterMs != null
      ? item.delayAfterMs
      : defaultDelayMs;

    const el = document.querySelector(selector);
    if (!el) {
      console.warn(`Element not found for selector: ${selector}`);
      continue;
    }

    if (el.disabled) {
      console.warn(`Element is disabled for selector: ${selector}`);
      continue;
    }

    el.scrollIntoView({ behavior: "instant", block: "nearest" });
    el.focus({ preventScroll: true });
    el.click();

    if (waitMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, waitMs));
    }
  }
}

// Listen for messages sent from sidepanel.js
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === "fillForm") {
    (async () => {
      if (Array.isArray(message.positions) && message.positions.length > 0) {
        await clickRadioButtons(message.positions);
      }
      if (Array.isArray(message.dropdownSelections) && message.dropdownSelections.length > 0) {
        await selectDropdownOptions(message.dropdownSelections);
      }
      if (Array.isArray(message.clickSelectors) && message.clickSelectors.length > 0) {
        await clickElementsBySelector(message.clickSelectors);
      }
      sendResponse({ status: "done" });
    })();
    return true; // Keeps the message channel open until all actions finish
  }

  if (message.action === "clickRadioButtons" && Array.isArray(message.positions)) {
    clickRadioButtons(message.positions).then(() => {
      sendResponse({ status: "done" });
    });
    return true;
  }

  if (message.action === "selectDropdownOptions" && Array.isArray(message.dropdownSelections)) {
    selectDropdownOptions(message.dropdownSelections).then(() => {
      sendResponse({ status: "done" });
    });
    return true;
  }

  if (message.action === "clickElementsBySelector" && Array.isArray(message.clickSelectors)) {
    clickElementsBySelector(message.clickSelectors).then(() => {
      sendResponse({ status: "done" });
    });
    return true;
  }
});

