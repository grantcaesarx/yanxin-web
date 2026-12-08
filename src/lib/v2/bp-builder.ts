import {
  BP_TITLE_FALLBACK,
  ensureBpComplete,
  renderBp,
  type BpDocument,
  type BpInput,
} from './bp';
import { BP_TEMPLATES } from './bp-content';

/**
 * 组件侧唯一 BP 装配入口（ADR-002 D1 / ADR-003 D9 + patch v1.1 §5）：
 * 模板不进 components/**，产出前走分环境完整性校验；
 * 生产环境校验失败时回落真正安全的保底文档（标题回退「商业计划书」+ 过滤空/异常段），不原样渲染损坏文档。
 */
export function buildBpDocument(input: BpInput): BpDocument {
  const doc = renderBp(BP_TEMPLATES, input);
  return ensureBpComplete(doc, () => ({
    source: 'template',
    ideaKey: doc.ideaKey,
    displayTitle: BP_TITLE_FALLBACK,
    sections: doc.sections.filter((s) => s.text.trim().length > 0),
  }));
}
