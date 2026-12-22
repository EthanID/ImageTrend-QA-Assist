document.addEventListener("DOMContentLoaded", () => {
  window.focus();

  const selectors = Array.from(document.querySelectorAll(".selector"));
  const lastSelectorIndex = selectors.length - 1;
  const lastSelector = selectors[lastSelectorIndex];
  let currentIndex = 0;
  let selectedAnswers = [];
  let isSubmitting = false;

  // Visually indicate the active selector row
  function updateActiveHighlight() {
    selectors.forEach((selector, idx) => {
      if (idx === currentIndex) {
        selector.style.outline = "2px solid #2563eb";
        selector.style.outlineOffset = "2px";
        selector.scrollIntoView({ behavior: "smooth", block: "nearest" });
      } else {
        selector.style.outline = "none";
      }
    });
  }

  // Collect the selected radio button's value from each selector into an array
  function storeSelectedAnswers() {
    selectedAnswers = selectors.map((selector) => {
      const checkedRadio = selector.querySelector('input[type="radio"]:checked');
      return checkedRadio ? checkedRadio.value : null;
    });

    return selectedAnswers;
  }

  // Reset all rows back to their default first option for the next CQI report
  function resetFormSelections() {
    selectors.forEach((selector) => {
      const firstRadio = selector.querySelector('input[type="radio"]');
      if (firstRadio) {
        firstRadio.checked = true;
      }
    });
    currentIndex = 0;
    updateActiveHighlight();
  }

  // Run the submission logic and reset the side panel afterward
  async function triggerSubmit() {
    if (isSubmitting) return;
    isSubmitting = true;

    try {
      const answers = storeSelectedAnswers();
      const succeeded = await onFinalButtonSubmit(answers);
      if (succeeded) {
        await new Promise((resolve) => setTimeout(resolve, 250));
        resetFormSelections();
      }
    } finally {
      isSubmitting = false;
    }
  }

  // Keep keyboard position in sync if an option is clicked manually with a mouse
  selectors.forEach((selector, idx) => {
    selector.addEventListener("change", (e) => {
      if (!e.isTrusted) return;

      if (idx === lastSelectorIndex) {
        if (e.target.value === "completed" || e.target.value === "needs-fixin") {
          triggerSubmit();
        }
        return;
      }

      if (idx === 0 && e.target.value === "non-ems") {
        currentIndex = lastSelectorIndex;
      } else {
        currentIndex = Math.min(idx + 1, lastSelectorIndex);
      }
      updateActiveHighlight();
    });
  });

  // Also trigger submission if "Completed" is clicked with a mouse while already checked
  if (lastSelector) {
    lastSelector.addEventListener("click", (e) => {
      const radio = e.target.closest('input[type="radio"]');
      if (radio && (radio.value === "completed" || radio.value === "needs-fixin")) {
        triggerSubmit();
      }
    });
  }

  document.addEventListener("keydown", (e) => {
    // Ignore shortcuts when Ctrl, Alt, or Cmd/Meta are held down
    if (e.ctrlKey || e.altKey || e.metaKey) return;

    // Jump to the first selector on `, or reset all selectors to their first option if already there
    if (e.key === "`") {
      e.preventDefault();
      if (currentIndex === 0) {
        resetFormSelections();
      } else {
        currentIndex = 0;
        updateActiveHighlight();
      }
      return;
    }

    // Step back to the previous selector (jumping back to Report Type if Non-EMS was chosen)
    if (e.key === "Backspace") {
      e.preventDefault();
      if (currentIndex > 0) {
        const isNonEms = selectors[0]?.querySelector('input[value="non-ems"]')?.checked;
        if (currentIndex === lastSelectorIndex && isNonEms) {
          currentIndex = 0;
        } else {
          currentIndex--;
        }
        updateActiveHighlight();
      }
      return;
    }

    // Select radio button 1-9 for the current selector and advance (or submit on the last row)
    if (/^[1-9]$/.test(e.key)) {
      const optionIndex = parseInt(e.key, 10) - 1;
      const currentSelector = selectors[currentIndex];
      const radios = currentSelector.querySelectorAll('input[type="radio"]');

      if (optionIndex < radios.length) {
        const chosenRadio = radios[optionIndex];
        chosenRadio.checked = true;
        chosenRadio.dispatchEvent(new Event("change", { bubbles: true }));

        if (currentIndex === lastSelectorIndex) {
          if (chosenRadio.value === "completed" || chosenRadio.value === "needs-fixin") {
            triggerSubmit();
          }
          return;
        }

        if (currentIndex === 0 && chosenRadio.value === "non-ems") {
          currentIndex = lastSelectorIndex;
        } else {
          currentIndex = Math.min(currentIndex + 1, lastSelectorIndex);
        }
        updateActiveHighlight();
      }
    }
  });

  window.addEventListener("focus", updateActiveHighlight);
  updateActiveHighlight();
});

/**
 * Maps the 14 selected side panel answers to 1-based radio button indices,
 * 1-based dropdown selections, and page button selectors, then sends them to content.js.
 * @param {string[]} answers - Ordered array of selected radio button values
 * @returns {Promise<boolean>} True if content.js received and executed the fill command
 */
async function onFinalButtonSubmit(answers) {
  console.log("Form submitted with answers:", answers);
  const positions = [];
  const dropdownSelections = [];
  const clickSelectors = [];

  // 0: Report Type ("ems" vs "non-ems")
  if (answers[0] === "ems") {
    positions.push(1, 3, 5, 7, 10, 12);
    dropdownSelections.push({ dropdown: 3, option: 2 });

    // 1: SSN
    if (answers[1] === "full") {
      dropdownSelections.push({ dropdown: 4, option: 2 });
    } else if (answers[1] === "last-4") {
      dropdownSelections.push({ dropdown: 4, option: 3 });
    } else if (answers[1] === "none") {
      dropdownSelections.push({ dropdown: 4, option: 4 });
    }

    // 2: Vitals
    if (answers[2] === "good") {
      dropdownSelections.push({ dropdown: 5, option: 2 });
    } else if (answers[2] === "bp") {
      dropdownSelections.push({ dropdown: 5, option: 3 });
    } else if (answers[2] === "pulse") {
      dropdownSelections.push({ dropdown: 5, option: 4 });
    } else if (answers[2] === "spo2") {
      dropdownSelections.push({ dropdown: 5, option: 5 });
    } else if (answers[2] === "rr") {
      dropdownSelections.push({ dropdown: 5, option: 6 });
    }

    // 3: Sugar
    if (answers[3] === "good") {
      positions.push(15);
    } else if (answers[3] === "missing") {
      positions.push(17);
    } else if (answers[3] === "none") {
      positions.push(16);
    }

    // 4: EKG
    if (answers[4] === "good") {
      dropdownSelections.push({ dropdown: 6, option: 2 });
    } else if (answers[4] === "proc-missing") {
      dropdownSelections.push({ dropdown: 6, option: 4 });
    } else if (answers[4] === "interp-missing") {
      dropdownSelections.push({ dropdown: 6, option: 3 });
    } else if (answers[4] === "none") {
      dropdownSelections.push({ dropdown: 6, option: 5 });
    }

    // 5: Controlled Substance
    if (answers[5] === "correct") {
      positions.push(36);
    } else if (answers[5] === "wrong") {
      positions.push(37);
    }

    // 6: Meds
    if (answers[6] === "good") {
      positions.push(18, 21, 24);
    } else if (answers[6] === "no-dose") {
      positions.push(19, 21, 24);
    } else if (answers[6] === "no-route") {
      positions.push(18, 22, 24);
    } else if (answers[6] === "no-response") {
      positions.push(18, 21, 25);
    } else if (answers[6] === "none") {
      positions.push(20, 23, 26);
    }

    // 7: Mileage
    if (answers[7] === "present") {
      positions.push(29);
    } else if (answers[7] === "missing") {
      positions.push(30);
    }

    // 8: Crew Roles
    if (answers[8] === "correct") {
      positions.push(32);
    } else if (answers[8] === "incorrect") {
      positions.push(33);
    }

    // 9: County Resident
    if (answers[9] === "yes") {
      positions.push(34);
    } else if (answers[9] === "no") {
      positions.push(35);
    }

    // 10: Consent Forms
    if (answers[10] === "good") {
      dropdownSelections.push({ dropdown: 7, option: 2 });
    } else if (answers[10] === "missing") {
      dropdownSelections.push({ dropdown: 7, option: 5 });
    }

    // 11: Patient / Rep Signature
    if (answers[11] === "patient") {
      positions.push(39, 46);
    } else if (answers[11] === "rep") {
      positions.push(41, 44);
    }

    // 12: AIC Signature
    if (answers[12] === "signed") {
      positions.push(42);
    } else if (answers[12] === "missing") {
      positions.push(43);
    }
  } else if (answers[0] === "non-ems") {
    // Non-EMS reports skip clinical/transport fields and proceed directly to Status
  }

  // 13: Status
  if (answers[13] === "completed") {
    dropdownSelections.push({ dropdown: 1, option: 4 });
    dropdownSelections.push({ dropdown: 2, option: 1 });
    clickSelectors.push('button.top-bar-button[data-bind*="lockOrUnlockIncident"]');
  } else if (answers[13] === "needs-fixin") {
    dropdownSelections.push({ dropdown: 1, option: 3 });
    dropdownSelections.push({ dropdown: 2, option: 3 });
    clickSelectors.push(
      { selector: 'button.top-bar-button[data-bind*="openMessages"]', delayAfterMs: 1000 },
      "#runform-messages-new-button"
    );
  }

  // Send radio button positions, dropdown selections, and button selectors to content.js
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return false;

  try {
    await chrome.tabs.sendMessage(tab.id, {
      action: "fillForm",
      positions,
      dropdownSelections,
      clickSelectors
    });
    return true;
  } catch (err) {
    console.error("Could not reach content.js. Ensure you are on the CQIReview page and reload it:", err);
    return false;
  }
}

