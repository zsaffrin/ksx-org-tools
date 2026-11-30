import { useState } from 'react';
import type { ReactNode } from 'react';
import { useCurrentTab, useNav, useSOQLBuilder } from '../../../hooks';
import { addAssignmentLinks, requestFrameAccess } from '../../../utilities';
import { Button } from '../../ui';
import { FaCheckCircle, FaTimesCircle } from 'react-icons/fa';
import ContextActionSection from './ContextActionSection';
import './ContextActions.css';

interface ContextActionsProps {
  params?: {
    baseUrl?: string | null,
    domain?: string | null,
    homeUrl?: string | null,
    protocol?: string | null,
    pageName?: string | null,
    pageType?: string | null,
    sObject?: string | null,
    recordId?: string | null,
    apexPage?: string | null,
    apexArgs?: { [key: string]: string | null } | null,
  }
}

interface LogCopyResult {
  type?: string,
  content?: string | null,
}

const ContextActions = ({ params }: ContextActionsProps) => {
  const currentTab = useCurrentTab();
  const { buildUrl, navigate } = useNav();
  const SOQLBuilder = useSOQLBuilder();
  const [logCopyResult, setLogCopyResult] = useState<LogCopyResult | null>(null);
  const [assignmentLinkResult, setAssignmentLinkResult] = useState<LogCopyResult | null>(null);

  const actionItems: ReactNode[] = [];
  const pageItems: ReactNode[] = [];
  const queryItems: ReactNode[] = [];
  
  // Job Administration > Pending Jobs runner
  if (params?.apexPage?.includes('JobsPending')) {
    const args = {
      ...params.apexArgs,
      threads: 10,
    };

    actionItems.push((
      <Button
        title='threads=10'
        action={() => navigate({
          type: 'apex',
          page: 'KimbleOne__JobsPending',
          redirect: true
        }, args)}
      />
    ));
  }

  // Activity Assignment
  if (params?.sObject?.includes('ActivityAssignment__c') && params?.recordId) {
    actionItems.push((
      <Button
        title='Open Assignment Usage Pattern'
        action={() => navigate({
          type: 'apex',
          page: 'KimbleOne__ActivityAssignmentRates'
        }, { id: params.recordId || null })}
      />
    ));
  }

  // Assignment planner (e.g. ActivityAssignmentsDelivery): add a link to each
  // assignment's record next to its action cog. The planner is a VF page in a
  // Lightning iframe, and the Lightning URL around it varies, so offer this on
  // every non-setup page and report what was found.
  if (params?.pageType != 'setup' && params?.homeUrl) {
    const lightningBaseUrl = `${params.protocol || 'https:'}//${params.homeUrl}`;

    const triggerAssignmentLinks = () => {
      setAssignmentLinkResult(null);
      // Request first, straight from the click, so Chrome keeps the user gesture
      requestFrameAccess()
        .then((granted) => {
          if (!granted) {
            throw new Error('Access to *.force.com was not granted, so the planner frame cannot be reached.');
          }
          return addAssignmentLinks(currentTab.id || 0, lightningBaseUrl);
        })
        .then(({ added, total, frameHosts }) => {
          const reachedVfFrame = frameHosts.some((host) => host.endsWith('.vf.force.com'));
          if (total == 0 && !reachedVfFrame) {
            setAssignmentLinkResult({
              type: 'error',
              content: `Could not reach the Visualforce frame (ran in: ${frameHosts.join(', ') || 'no frames'}). `
                + 'Check the extension\'s Site access in chrome://extensions, then reload the page.',
            });
          } else if (total == 0) {
            setAssignmentLinkResult({
              type: 'error',
              content: 'No assignments found on this page. Wait for the planner to finish loading.',
            });
          } else {
            setAssignmentLinkResult({
              type: 'success',
              content: added > 0
                ? `Linked ${added} assignment${added == 1 ? '' : 's'}`
                : `All ${total} assignments already linked`,
            });
          }
        })
        .catch((err) => setAssignmentLinkResult({
          type: 'error',
          content: err?.message || String(err),
        }));
    };

    actionItems.push((
      <Button
        title='Add Assignment Links'
        action={triggerAssignmentLinks}
      />
    ));

    if (assignmentLinkResult) {
      const isSuccess = assignmentLinkResult.type == 'success';
      actionItems.push((
        <div className={`log-copy-result ${isSuccess ? 'success' : 'error'}`}>
          {isSuccess ? <FaCheckCircle /> : <FaTimesCircle />}
          {assignmentLinkResult.content}
        </div>
      ));
    }
  }

  // Delivery Engagement
  if (params?.sObject?.includes('DeliveryGroup__c') && params?.recordId) {
    pageItems.push((
      <Button
        title='Expense Forecasting'
        action={() => navigate({
          type: 'apex',
          page: 'KimbleOne__ActivityExpenseCategoryProfiles'
        }, { id: params.recordId || null })}
        withCopy={buildUrl({
          type: 'apex',
          page: 'KimbleOne__ActivityExpenseCategoryProfiles'
        }, { id: params.recordId || null })}
      />
    ));

    queryItems.push((
      <Button
        title='Assignments on Engagement'
        action={() => {
          const soql = SOQLBuilder.getQueryForAssignmentsByEngagement(params.recordId);
          navigator.clipboard.writeText(soql);
        }}
      />
    ), (
      <Button
        title='Time Entries on Engagement'
        action={() => {
          const soql = SOQLBuilder.getQueryForTimeEntriesByEngagement(params.recordId);
          navigator.clipboard.writeText(soql);
        }}
      />
    ));
  }

  // Setup pages
  if (params?.pageType == 'setup') {
    // Debug Log Detail
    if (params.pageName == 'ApexDebugLogDetail') {
      const getLogContent = () => {
        const frame = document.querySelector('iframe');
        if (frame) {
          try {
            const textContent = frame.contentWindow?.document.querySelector('pre.codeBlock')?.textContent;
            return ({
              type: 'success',
              content: textContent,
            });
          } catch (err) {
            return ({
              type: 'error',
              content: JSON.stringify(err) || 'getLogContent generic catch',
            });
          }
        } else {
          return ({
            type: 'error',
            content: 'No iframe found',
          });
        }
      };

      const triggerContentCopy = () => {
        chrome.scripting.executeScript({
          target: { tabId: currentTab.id || 0 },
          func: getLogContent,
        }).then((results) => {
          const result: LogCopyResult = results[0]?.result || {};
          if (result.type == 'success') {
            navigator.clipboard.writeText(result.content || '');
          }
          setLogCopyResult(result);
        });
      };

      let result;
      if (logCopyResult) {
        let classString = 'log-copy-result';
        let icon;
        let content = logCopyResult.content;
        if (logCopyResult.type == 'success') {
          classString += ' success';
          icon = <FaCheckCircle />;
          content = 'Log copied to clipboard';
        }
        if (logCopyResult.type == 'error') {
          classString += ' error';
          icon = <FaTimesCircle />;
          content = JSON.stringify(logCopyResult);
        }
        result = (
          <div className={classString}>
            {icon}
            {content}
          </div>
        );
      }
      
      actionItems.push((
        <Button
          title='Copy Log Content'
          action={triggerContentCopy}
        />
      ), result);
    }
  }

  return actionItems.length > 0 || pageItems.length > 0 || queryItems.length > 0 ? (
    <div className="context-actions-layout">
      {actionItems.length > 0 && <ContextActionSection title='Actions' content={actionItems} />}
      {pageItems.length > 0 && <ContextActionSection title='Pages' content={pageItems} />}
      {queryItems.length > 0 && <ContextActionSection title='Query Snippets' content={queryItems} />}
    </div>
  ) : null;
};

export default ContextActions;
