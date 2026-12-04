import { renderBp, type BpDocument, type BpInput } from './bp';
import { BP_TEMPLATES } from './bp-content';

/**
 * 组件侧唯一 BP 装配入口（ADR-002 D1：模板不进 components/**）。
 */
export function buildBpDocument(input: BpInput): BpDocument {
  return renderBp(BP_TEMPLATES, input);
}
