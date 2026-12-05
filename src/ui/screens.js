import { GAME_STATES } from "../config.js";

function createElement(tagName, className, text) {
  const element = document.createElement(tagName);

  if (className) {
    element.className = className;
  }
  if (text) {
    element.textContent = text;
  }

  return element;
}

function createButton(label, className, onClick) {
  const button = createElement("button", `button ${className}`, label);
  button.type = "button";
  button.addEventListener("click", onClick);
  return button;
}

function createControlItem(label, keys) {
  const item = createElement("li");
  item.append(createElement("span", "", label), createElement("kbd", "", keys));
  return item;
}

function createTitleScreen(onStart) {
  const section = createElement("div", "screen-card");
  section.setAttribute("aria-labelledby", "screen-title");

  const copy = createElement("div", "screen-copy");
  copy.append(
    createElement("p", "eyebrow", "A quiet puzzle in the grainworks"),
  );

  const title = createElement("h1", "screen-title", "Silo-Chute Heliostat");
  title.id = "screen-title";
  copy.append(title);
  copy.append(
    createElement(
      "p",
      "screen-description",
      "Turn the mirrors. Catch the sunlight. Guide it through a maze of grain and steel before the day runs out.",
    ),
  );

  const controls = createElement("ul", "control-strip");
  controls.append(
    createControlItem("Rotate", "Q / E"),
    createControlItem("Select", "← / →"),
    createControlItem("Wait", "SPACE"),
  );
  copy.append(controls);

  const action = createElement("div", "screen-action");
  action.append(createButton("Start game", "button--primary", onStart));
  action.append(createElement("span", "action-note", "A new shift awaits"));

  section.append(copy, action);
  return section;
}

function createPlaceholderScreen(onReturnToTitle, level) {
  const section = createElement("div", "screen-card");
  section.setAttribute("aria-labelledby", "screen-title");

  const copy = createElement("div", "screen-copy");
  copy.append(createElement("p", "eyebrow", `Level ${level.id} · ${level.name}`));

  const title = createElement("h1", "screen-title", "The first light is near");
  title.id = "screen-title";
  copy.append(title);
  copy.append(
    createElement(
      "p",
      "screen-description",
      "Move across the larger world, collect coins and gems, and cross the stone, wood, and steel platforms.",
    ),
  );
  copy.append(createElement("span", "placeholder-tag", "Environment test"));

  const action = createElement("div", "screen-action");
  action.append(
    createButton("Return to title", "button--secondary", onReturnToTitle),
  );

  section.append(copy, action);
  return section;
}

function createGameOverScreen(onReturnToTitle) {
  const section = createElement("div", "screen-card");
  section.setAttribute("aria-labelledby", "screen-title");

  const copy = createElement("div", "screen-copy");
  copy.append(createElement("p", "eyebrow", "Shift ended"));

  const title = createElement("h1", "screen-title", "Game over");
  title.id = "screen-title";
  copy.append(title);
  copy.append(
    createElement(
      "p",
      "screen-description",
      "The player has lost all health. Return to the title to begin a new run.",
    ),
  );

  const action = createElement("div", "screen-action");
  action.append(
    createButton("Return to title", "button--secondary", onReturnToTitle),
  );

  section.append(copy, action);
  return section;
}

function createLevelCompleteScreen(level, onNextLevel, onRestartLevel, onReturnToTitle) {
  const section = createElement("div", "screen-card");
  section.setAttribute("aria-labelledby", "screen-title");

  const copy = createElement("div", "screen-copy");
  copy.append(createElement("p", "eyebrow", `Level ${level.id} complete`));
  copy.append(createElement("h1", "screen-title", level.name));
  copy.append(
    createElement(
      "p",
      "screen-description",
      "The destination is reached. Continue to the next level or replay this level.",
    ),
  );

  const action = createElement("div", "screen-action");
  action.append(createButton("Next level", "button--primary", onNextLevel));
  action.append(createButton("Restart level", "button--secondary", onRestartLevel));
  action.append(createButton("Return to title", "button--secondary", onReturnToTitle));
  section.append(copy, action);
  return section;
}

function createVictoryScreen(onRestartLevel, onReturnToTitle) {
  const section = createElement("div", "screen-card");
  section.setAttribute("aria-labelledby", "screen-title");

  const copy = createElement("div", "screen-copy");
  copy.append(createElement("p", "eyebrow", "Campaign complete"));
  copy.append(createElement("h1", "screen-title", "All 10 levels conquered"));
  copy.append(
    createElement(
      "p",
      "screen-description",
      "The final destination is reached. Replay the ultimate challenge or return to the title.",
    ),
  );

  const action = createElement("div", "screen-action");
  action.append(createButton("Restart level", "button--primary", onRestartLevel));
  action.append(createButton("Return to title", "button--secondary", onReturnToTitle));
  section.append(copy, action);
  return section;
}

export function createScreens(container, {
  onStart,
  onReturnToTitle,
  onNextLevel,
  onRestartLevel,
  getCurrentLevel,
}) {
  return {
    render(state) {
      let screen;
      if (state === GAME_STATES.PLAYING) {
        screen = createPlaceholderScreen(onReturnToTitle, getCurrentLevel());
      } else if (state === GAME_STATES.GAME_OVER) {
        screen = createGameOverScreen(onReturnToTitle);
      } else if (state === GAME_STATES.LEVEL_COMPLETE) {
        screen = createLevelCompleteScreen(
          getCurrentLevel(),
          onNextLevel,
          onRestartLevel,
          onReturnToTitle,
        );
      } else if (state === GAME_STATES.VICTORY) {
        screen = createVictoryScreen(onRestartLevel, onReturnToTitle);
      } else {
        screen = createTitleScreen(onStart);
      }

      container.replaceChildren(screen);
    },
  };
}
