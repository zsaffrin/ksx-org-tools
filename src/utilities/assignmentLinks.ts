interface AssignmentLinkResult {
  added: number,
  total: number,
}

interface AssignmentLinkSummary extends AssignmentLinkResult {
  /** Hosts of the frames the script actually ran in */
  frameHosts: string[],
}

/** The assignment planner is a VF page in a *.vf.force.com iframe; Chrome
 *  silently skips frames the extension has no host access to. */
const FRAME_ORIGINS = ['https://*.force.com/*'];

/**
 * Runs inside the page (every frame) via chrome.scripting.executeScript, so it
 * must be self-contained: no imports or outer-scope references.
 *
 * Port of the Classic bookmarklet: next to each assignment's action cog, add an
 * "Open Assignment" button linking to the ActivityAssignment__c record. The assignment planner
 * (e.g. ActivityAssignmentsDelivery) renders a hidden
 * <div class="toolbar-icons" assignment-id="..."> per row inside the narrow
 * td.action-col (which clips overflow), so the button goes under the resource
 * name in the next cell, falling back to the toolbar's parent elsewhere.
 *
 * The planner redraws rows on filter/zoom changes, so a MutationObserver keeps
 * adding links until the frame reloads.
 */
const injectAssignmentLinks = (lightningBaseUrl: string): AssignmentLinkResult & { host: string } => {
  const LINK_ATTR = 'data-ksx-assignment-link';
  const SELECTOR = 'div.toolbar-icons[assignment-id]';

  const addLinks = () => {
    let added = 0;
    document.querySelectorAll(SELECTOR).forEach((toolbar) => {
      const assignmentId = toolbar.getAttribute('assignment-id');
      const actionCell = toolbar.closest('td.action-col');
      const container = actionCell?.nextElementSibling?.querySelector('.resnm')
        || toolbar.parentElement;
      if (!assignmentId || !container) return;

      const alreadyLinked = Array.from(container.children).some((child) => (
        child.getAttribute(LINK_ATTR) == assignmentId
      ));
      if (alreadyLinked) return;

      // A link styled as a Classic button (the planner loads Salesforce's
      // .btn styles), so middle-click / cmd-click still work
      const link = document.createElement('a');
      link.href = `${lightningBaseUrl}/lightning/r/${encodeURIComponent(assignmentId)}/view`;
      link.target = '_blank';
      link.rel = 'noopener';
      link.className = 'btn';
      link.title = 'Open Activity Assignment record (KSX Org Tools)';
      link.textContent = 'Open Assignment';
      link.style.display = 'inline-block';
      link.style.margin = '2px 0 0';
      link.style.padding = '1px 5px';
      link.style.fontSize = '10px';
      link.style.whiteSpace = 'nowrap';
      link.style.textDecoration = 'none';

      const wrapper = document.createElement('div');
      wrapper.setAttribute(LINK_ATTR, assignmentId);
      wrapper.appendChild(link);
      container.appendChild(wrapper);
      added += 1;
    });
    return added;
  };

  const added = addLinks();

  // Persisted on the isolated-world window, so repeat clicks don't stack observers
  const state = window as unknown as { __ksxAssignmentLinkObserver?: MutationObserver };
  if (!state.__ksxAssignmentLinkObserver && document.body) {
    let scheduled = false;
    const observer = new MutationObserver(() => {
      if (scheduled) return;
      scheduled = true;
      requestAnimationFrame(() => {
        scheduled = false;
        addLinks();
      });
    });
    observer.observe(document.body, { childList: true, subtree: true });
    state.__ksxAssignmentLinkObserver = observer;
  }

  return {
    added,
    total: document.querySelectorAll(SELECTOR).length,
    host: location.host,
  };
};

/** Ask for *.force.com frame access if it is withheld (e.g. site access set to
 *  "On click"). Resolves true without prompting when already granted. Must be
 *  called directly from a click handler so Chrome sees the user gesture. */
const requestFrameAccess = () => chrome.permissions.request({ origins: FRAME_ORIGINS });

/** Inject assignment links into every frame of the tab and total the results.
 *  Frames the extension has no host access to are skipped by Chrome. */
const addAssignmentLinks = async (
  tabId: number,
  lightningBaseUrl: string,
): Promise<AssignmentLinkSummary> => {
  const results = await chrome.scripting.executeScript({
    target: { tabId, allFrames: true },
    func: injectAssignmentLinks,
    args: [lightningBaseUrl],
  });

  return results.reduce<AssignmentLinkSummary>((acc, frame) => ({
    added: acc.added + (frame.result?.added || 0),
    total: acc.total + (frame.result?.total || 0),
    frameHosts: frame.result?.host ? [...acc.frameHosts, frame.result.host] : acc.frameHosts,
  }), { added: 0, total: 0, frameHosts: [] });
};

export type { AssignmentLinkResult, AssignmentLinkSummary };
export { addAssignmentLinks, requestFrameAccess };
