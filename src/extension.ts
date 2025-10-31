import * as vscode from 'vscode'

/** =============== 统一图标类型 & 字典 =============== */
type Icons = {
  scalar: string
  vector: string
  colvectorUp: string
  colvectorDown: string
  tensor2: string
  tensorN: string
}

const ICONS_EMOJI: Icons = {
  scalar: '•',
  vector: '➡️',
  colvectorUp: '⬆️',
  colvectorDown: '⬇️',
  tensor2: '↔️',
  tensorN: '🧊'
}

const ICONS_UNICODE: Icons = {
  scalar: '•',
  vector: '→',
  colvectorUp: '↑',
  colvectorDown: '↓',
  tensor2: '⇄',
  tensorN: '▩'
}

/** 需要跳过 inlay 的函数名（小写匹配） */
const skipOps = new Set([
  'dot', 'matmul', 'outer', 'concat', 'cross',
  'einsum', 'sum', 'mean', 'max', 'min', 'transpose', 'permute',
  'reshape', 'flatten', 'squeeze', 'unsqueeze', 'broadcast', 'broadcast_sum',
  'conv', 'conv2d'
])

/** 语言关键字/常见保留字（小写匹配） */
const skipKeywords = new Set([
  'const', 'let', 'var', 'function', 'class', 'return', 'if', 'else', 'for', 'while', 'switch', 'case', 'break', 'continue',
  'import', 'from', 'export', 'default', 'new', 'try', 'catch', 'finally', 'await', 'async', 'yield', 'this',
  'def', 'pass', 'None', 'True', 'False', 'and', 'or', 'not', 'in', 'is', 'lambda', 'with', 'as', 'elif', 'raise', 'except'
].map(s => s.toLowerCase()))

/** =============== 扩展激活（仅注册 InlayHintsProvider） =============== */
export function activate(context: vscode.ExtensionContext) {
  const selector: vscode.DocumentSelector = [
    { language: 'typescript', scheme: 'file' },
    { language: 'javascript', scheme: 'file' },
    { language: 'typescriptreact', scheme: 'file' },
    { language: 'javascriptreact', scheme: 'file' },
    { language: 'python', scheme: 'file' }
  ]

  context.subscriptions.push(
    vscode.languages.registerInlayHintsProvider(selector, new TensorInlayProvider())
  )
}

export function deactivate() { }

/** =============== Inlay Hint（对所有变量名加 inlay，跳过 op 名） =============== */
class TensorInlayProvider implements vscode.InlayHintsProvider {
  provideInlayHints(
    document: vscode.TextDocument,
    range: vscode.Range
  ): vscode.ProviderResult<vscode.InlayHint[]> {
    const hints: vscode.InlayHint[] = []
    const text = document.getText(range)
    const startLine = range.start.line
    const lines = text.split(/\r?\n/)

    // 用于去重（同一位置只放一次）
    const used = new Set<string>()

    // 简单的 token 扫描：匹配标识符
    const ident = /[A-Za-z_$][\w$']*/g

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]
      ident.lastIndex = 0
      let m: RegExpExecArray | null

      while ((m = ident.exec(line))) {
        const raw = m[0]
        const name = stripPrime(raw)
        const colStart = m.index
        const colAfter = colStart + raw.length

        // 1) 跳过关键字
        if (skipKeywords.has(name.toLowerCase())) continue

        // 2) 跳过“函数名”（op 调用名）：紧随其后是 '(' 且名字在 skipOps 清单内
        const after = line.slice(colAfter).trimStart()
        const nextCharIsParen = after.startsWith('(')
        if (nextCharIsParen && skipOps.has(name.toLowerCase())) continue

        // 3) 推断命名规则
        const info = inferFromName(name)
        if (!info) continue

        // 4) 插入 inlay（位置去重）
        const key = `${startLine + i}:${colAfter}`
        if (used.has(key)) continue
        used.add(key)

        const pos = new vscode.Position(startLine + i, colAfter)
        const label = ` ${info.icon} ${info.desc}`
        const hint = new vscode.InlayHint(pos, label, vscode.InlayHintKind.Type)
        hint.tooltip = info.tooltip
        hints.push(hint)
      }
    }

    return hints
  }
}

/** =============== 命名解析（仅看变量名） =============== */
/**
 * 支持：
 *  - *_vec / *_vec_u
 *  - *_colvec / *_colvec_u   （列向量箭头方向可通过设置切换）
 *  - *_tensor2 / *_tensor2h / *_tensor2v  （可附尺寸：*_tensor2_3x3）
 *  - *_tensorK (K>=3)        （可附尺寸：*_tensor3_2x3x4）
 *  - *_scalar
 *  - 末尾 *_u → 使用 Unicode 图标字典，其余使用 Emoji 图标字典
 */
function inferFromName(name: string) {
  const parts = name.split('_')
  const last = parts[parts.length - 1] || ''
  const prev = parts.length > 1 ? parts[parts.length - 2] : ''
  const useUnicode = last === 'u'

  const cfg = vscode.workspace.getConfiguration('tensorHints')
  const colvecUseUp = cfg.get<boolean>('colvecUseUpArrow', false)

  const ICONS = useUnicode ? ICONS_UNICODE : ICONS_EMOJI
  const sizeToken = getSizeToken(parts, useUnicode)

  // 列向量：*_colvec
  if (isTag(parts, useUnicode, /^colvec$/i)) {
    const icon = colvecUseUp ? ICONS.colvectorUp : ICONS.colvectorDown
    return { icon, desc: sizeToken ?? '[M×1]', tooltip: `列向量（${useUnicode ? 'Unicode' : 'Emoji'}）` }
  }

  // 行向量：*_vec
  if (isTag(parts, useUnicode, /^vec$/i)) {
    return { icon: ICONS.vector, desc: sizeToken ?? '[N]', tooltip: `向量（${useUnicode ? 'Unicode' : 'Emoji'}）` }
  }

  // 二维张量（矩阵）：tensor2 / tensor2h / tensor2v
  const tagTensor2 = useUnicode ? prev : last
  const isT2 = /^(tensor2|tensor2h|tensor2v)$/i.test(tagTensor2)
  if (isT2) {
    // Unicode：统一 ICONS.tensor2（⇄）
    // Emoji：tensor2h=⏩，tensor2v=⏫，tensor2=↔️
    let icon = ICONS.tensor2
    if (!useUnicode) {
      if (/^tensor2h$/i.test(tagTensor2)) icon = '⏩'
      else if (/^tensor2v$/i.test(tagTensor2)) icon = '⏫'
      else icon = ICONS.tensor2
    }
    return { icon, desc: sizeToken ?? '[M×N]', tooltip: `二维张量（${useUnicode ? 'Unicode' : 'Emoji'}）` }
  }

  // K 维张量（K >= 3）：*_tensorK
  const tk = parseTensorK(parts, useUnicode)
  if (tk) {
    return {
      icon: ICONS.tensorN,
      desc: tk.dimsText ?? `[${tk.rank}D]`,
      tooltip: `${tk.rank} 维张量（${useUnicode ? 'Unicode' : 'Emoji'}）`
    }
  }

  // 标量：*_scalar
  if (isTag(parts, useUnicode, /^scalar$/i)) {
    return { icon: ICONS.scalar, desc: '[scalar]', tooltip: `标量（${useUnicode ? 'Unicode' : 'Emoji'}）` }
  }

  // 不认识的命名：不加 inlay
  return null
}

/** =============== 小工具函数 =============== */
function isTag(parts: string[], useUnicode: boolean, re: RegExp): boolean {
  const last = parts[parts.length - 1] || ''
  const prev = parts.length > 1 ? parts[parts.length - 2] : ''
  return useUnicode ? re.test(prev) : re.test(last)
}

function getSizeToken(parts: string[], useUnicode: boolean): string | undefined {
  // 尺寸 token 放在 tag 的相邻分段上：
  //  - Emoji： ..._<tag>_<sizes>
  //  - Unicode：..._<tag>_<sizes>_u
  const last = parts[parts.length - 1] || ''
  const prev = parts.length > 1 ? parts[parts.length - 2] : ''
  const token = useUnicode ? last : prev
  if (/^\d+(x\d+)+$/i.test(token)) return `[${token.replace(/x/gi, '×')}]`
  return undefined
}

function parseTensorK(
  parts: string[],
  useUnicode: boolean
): { rank: number; dimsText?: string } | null {
  const last = parts[parts.length - 1] || ''
  const prev = parts.length > 1 ? parts[parts.length - 2] : ''
  const tag = useUnicode ? prev : last
  const m = /^(tensor)(\d+)$/i.exec(tag)
  if (!m) return null
  const rank = Number(m[2])
  if (rank < 3) return null

  const sizeToken = useUnicode ? last : parts.length > 2 ? parts[parts.length - 2] : ''
  if (/^\d+(x\d+)+$/i.test(sizeToken)) {
    return { rank, dimsText: `[${sizeToken.replace(/x/gi, '×')}]` }
  }
  return { rank }
}

function stripPrime(name: string): string {
  // 去掉末尾单个撇号：mA' -> mA
  return name.endsWith('\'') ? name.slice(0, -1) : name
}
