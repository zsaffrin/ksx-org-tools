import isSalesforceRecordId from './isSalesforceRecordId';
import {
  getApiHost,
  getSessionId,
  fetchApexLogs,
  downloadApexLog,
  deleteApexLogs,
  deleteAllApexLogs,
  formatLogSize,
  startUserTrace,
} from './salesforceApi';
import type { ApexLogRecord, UserTraceResult } from './salesforceApi';
import { addAssignmentLinks, requestFrameAccess } from './assignmentLinks';
import type { AssignmentLinkResult, AssignmentLinkSummary } from './assignmentLinks';

export {
  isSalesforceRecordId,
  getApiHost,
  getSessionId,
  fetchApexLogs,
  downloadApexLog,
  deleteApexLogs,
  deleteAllApexLogs,
  formatLogSize,
  startUserTrace,
  addAssignmentLinks,
  requestFrameAccess,
};
export type { ApexLogRecord, UserTraceResult, AssignmentLinkResult, AssignmentLinkSummary };
