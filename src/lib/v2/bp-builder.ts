import { ensureBpComplete, renderBp, type BpDocument, type BpInput } from './bp';
import { BP_TEMPLATES } from './bp-content';

/**
 * 组件侧唯一 BP 装配入口（ADR-002 D1 / ADR-003 D9）：模板不进 components/**，产出前走分环境完整性校验。
 */
export function buildBpDocument(input: BpInput): BpDocument {
  const doc = renderBp(BP_TEMPLATES, input);
  return ensureBpComplete(doc, () => doc);
}
