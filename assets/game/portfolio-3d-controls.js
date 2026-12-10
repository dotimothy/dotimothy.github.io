// Keep the visible action name as the accessible name when a control changes modes.
export function labelControl(control, label, iconName) {
  const icon = document.createElement('i');
  icon.className = 'fa fa-' + iconName;
  icon.setAttribute('aria-hidden', 'true');
  control.replaceChildren(icon, label);
}
