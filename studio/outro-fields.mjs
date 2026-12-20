import { outroGroups, socialPlatforms } from "./outro.mjs";

export function setupOutroFields(select, socials) {
  for (const [label, choices] of Object.entries(outroGroups)) {
    const group = document.createElement("optgroup");
    group.label = label;
    choices.forEach(([id, title]) => group.append(new Option(title, id)));
    select.append(group);
  }
  const rows = [];
  for (let index = 1; index <= 4; index++) {
    const row = document.createElement("div");
    row.className = "pair";
    const platform = document.createElement("select");
    platform.add(new Option("None", ""));
    socialPlatforms.forEach(value => platform.add(new Option(value, value)));
    const handle = document.createElement("input");
    handle.maxLength = 55;
    handle.placeholder = "@yournewsroom";
    for (const [label, input] of [[`Platform ${index}`, platform], [`Handle ${index}`, handle]]) {
      const wrap = document.createElement("label");
      input.setAttribute("aria-label", label);
      wrap.append(label, input);
      row.append(wrap);
    }
    rows.push({ platform, handle });
    socials.append(row);
  }
  return {
    read: () => rows.map(({ platform, handle }) => ({ platform: platform.value, handle: handle.value.trim() })),
    apply: values => rows.forEach(({ platform, handle }, i) => {
      platform.value = socialPlatforms.includes(values?.[i]?.platform) ? values[i].platform : "";
      handle.value = typeof values?.[i]?.handle === "string" ? values[i].handle.slice(0, 55) : "";
    })
  };
}
