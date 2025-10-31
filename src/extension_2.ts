import * as vscode from 'vscode'

/** 图标字典（只改这两个字典即可整体替换渲染风格） */
const ICONS_EMOJI = {
  scalar: '•',
  vector: '➡️',      // 行向量
  colvector: '⬇️',   // 列向量
  tensor2: '⬅️➡️',   // 二维（矩阵）
  tensorN: '🧊'      // 三维及以上
} as const

const ICONS_UNICODE = {
  scalar: '•',
  vector: '→',       // 行向量
  colvector: '↓',    // 列向量
  tensor2: '⇄',      // 二维（矩阵）
  tensorN: '▩'       // 三维及以上
} as const

export function activate(context: vscode.ExtensionContext) {
  const selector: vscode.DocumentSelector = [
    { language: 'typescript', scheme: 'file' },
    { language: 'javascript', scheme: 'file' },
    { language: 'typescriptreact', scheme: 'file' },
    { language: 'javascriptreact', scheme: 'file' },
    { language: 'python', scheme: 'file' }
  ]

  // Inlay Hints（行内）
  const hintProvider = new TensorHintProvider()
  context.subscriptions.push(
    vscode.languages.registerInlayHintsProvider(selector, hintProvider)
  )

  // CodeLens（行上方）
  const codeLensProvider = new TensorCodeLensProvider()
  context.subscriptions.push(
    vscode.languages.registerCodeLensProvider(selector, codeLensProvider)
  )

  // 一个“无操作”的命令，用于满足 CodeLens 必须带 command 的要求
  context.subscriptions.push(
    vscode.commands.registerCommand('tensorHints.showDetails', (msg?: string) => {
      if (msg) vscode.window.showInformationMessage(msg)
    })
  )
}

export function deactivate() { }

/** ===== Inlay Hint Provider（行内） ===== */
class TensorHintProvider implements vscode.InlayHintsProvider {
  provideInlayHints(
    document: vscode.TextDocument,
    range: vscode.Range
  ): vscode.ProviderResult<vscode.InlayHint[]> {
    const hints: vscode.InlayHint[] = []
    const text = document.getText(range)
    const lines = text.split(/\r?\n/)
    const startLine = range.start.line

    // 仅根据变量名判定（支持 JS/TS/Python 常见行）
    const decl =
      /(?:const|let|var)\s+([A-Za-z_$][\w$]*)\b|^\s*([A-Za-z_$][\w$]*)\s*=/

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]
      const m = decl.exec(line)
      if (!m) continue

      const name = (m[1] || m[2]).trim()
      const info = inferFromName(name)
      if (!info) continue

      const col = line.indexOf(name) + name.length
      const pos = new vscode.Position(startLine + i, col)
      const label = ` ${info.icon} ${info.desc}`
      const hint = new vscode.InlayHint(pos, label, vscode.InlayHintKind.Type)
      hint.tooltip = info.tooltip
      hints.push(hint)
    }

    return hints
  }
}

/** ===== CodeLens Provider（行上方浮出） ===== */
class TensorCodeLensProvider implements vscode.CodeLensProvider {
  onDidChangeCodeLenses?: vscode.Event<void>

  provideCodeLenses(
    document: vscode.TextDocument,
    _token: vscode.CancellationToken
  ): vscode.ProviderResult<vscode.CodeLens[]> {
    const cfg = vscode.workspace.getConfiguration('tensorHints')
    const enable = cfg.get<boolean>('enableCodeLens', true)
    if (!enable) return []

    const lenses: vscode.CodeLens[] = []
    const lineCount = document.lineCount

    const decl =
      /(?:const|let|var)\s+([A-Za-z_$][\w$]*)\b|^\s*([A-Za-z_$][\w$]*)\s*=/

    for (let i = 0; i < lineCount; i++) {
      const line = document.lineAt(i).text
      const m = decl.exec(line)
      if (!m) continue

      const name = (m[1] || m[2]).trim()
      const info = inferFromName(name)
      if (!info) continue

      const pos = new vscode.Position(i, 0)
      const range = new vscode.Range(pos, pos)

      const title = `${info.icon} ${info.title ?? info.desc}`
      const cmd: vscode.Command = {
        title,
        tooltip: info.tooltip,
        command: 'tensorHints.showDetails',
        arguments: [`${name}: ${info.icon} ${info.desc}`]
      }

      lenses.push(new vscode.CodeLens(range, cmd))
    }

    return lenses
  }
}

/** ===== 命名解析：仅看变量名，不做右值推理 ===== */
function inferFromName(name: string) {
  const parts = name.split('_')
  const last = parts[parts.length - 1] || ''
  const prev = parts.length > 1 ? parts[parts.length - 2] : ''

  // 是否使用 Unicode 字典（以 _u 结尾）
  const useUnicode = last === 'u'
  const ICONS = useUnicode ? ICONS_UNICODE : ICONS_EMOJI

  // 尺寸 token：例如 3x3 或 2x3x4
  const sizeToken = getSizeToken(parts, useUnicode)

  // 列向量：*_colvec / *_colvector（可加 _u）
  if (isTag(parts, useUnicode, /^colvec(tor)?$/i)) {
    return {
      icon: ICONS.colvector,
      desc: sizeToken ?? '[M×1]',
      title: 'Column Vector',
      tooltip: `列向量（${useUnicode ? 'Unicode' : 'Emoji'}）`
    }
  }

  // 行向量：*_vec / *_vector（可加 _u）
  if (isTag(parts, useUnicode, /^vec(tor)?$/i)) {
    return {
      icon: ICONS.vector,
      desc: sizeToken ?? '[N]',
      title: 'Vector',
      tooltip: `向量（${useUnicode ? 'Unicode' : 'Emoji'}）`
    }
  }

  // 二维张量（矩阵）：*_tensor2（可加 _u 以及尺寸 *_tensor2_3x3）
  if (isTag(parts, useUnicode, /^tensor2$/i)) {
    return {
      icon: ICONS.tensor2,
      desc: sizeToken ?? '[M×N]',
      title: 'Tensor2 (Matrix)',
      tooltip: `二维张量（${useUnicode ? 'Unicode' : 'Emoji'}）`
    }
  }

  // K 维张量：*_tensorK 或 *_tensorK_sizes（可加 _u）
  const tk = parseTensorK(parts, useUnicode)
  if (tk) {
    const { rank, dimsText } = tk
    return {
      icon: ICONS.tensorN,
      desc: dimsText ?? `[${rank}D]`,
      title: `Tensor${rank}`,
      tooltip: `${rank} 维张量（${useUnicode ? 'Unicode' : 'Emoji'}）`
    }
  }

  // 标量（可选）：*_scalar（可加 _u）
  if (isTag(parts, useUnicode, /^scalar$/i)) {
    return {
      icon: ICONS.scalar,
      desc: '[scalar]',
      title: 'Scalar',
      tooltip: `标量（${useUnicode ? 'Unicode' : 'Emoji'}）`
    }
  }

  return null
}

/** 判断命名是否匹配某个标签（末段或末段前一位，考虑 _u） */
function isTag(parts: string[], useUnicode: boolean, re: RegExp): boolean {
  const last = parts[parts.length - 1] || ''
  const prev = parts.length > 1 ? parts[parts.length - 2] : ''
  if (useUnicode) return re.test(prev) // ..._<tag>_u
  return re.test(last) // ..._<tag>
}

/** 把 3x3 或 2x3x4 这种尺寸 token 转成 '[3×3]' 文本（如存在） */
function getSizeToken(parts: string[], useUnicode: boolean): string | undefined {
  const last = parts[parts.length - 1] || ''
  const prev = parts.length > 1 ? parts[parts.length - 2] : ''
  const token = useUnicode ? last : prev // ..._<sizes>_u 或 ..._<tag>_<sizes>
  if (/^\d+(x\d+)+$/i.test(token)) {
    return `[${token.replace(/x/gi, '×')}]`
  }
  return undefined
}

/** 解析 *_tensorK 或 *_tensorK_sizes（考虑 _u） */
function parseTensorK(
  parts: string[],
  useUnicode: boolean
): { rank: number; dimsText?: string } | null {
  const last = parts[parts.length - 1] || ''
  const prev = parts.length > 1 ? parts[parts.length - 2] : ''

  // 匹配 tensorK
  const tag = useUnicode ? prev : last
  const m = /^(tensor)(\d+)$/i.exec(tag)
  if (!m) return null

  const rank = Number(m[2])

  // 尺寸可能出现在：
  //  - Emoji 模式： ..._tensorK_2x3x4
  //  - Unicode 模式： ..._tensorK_2x3x4_u
  const sizeToken = useUnicode ? last : parts.length > 2 ? parts[parts.length - 2] : ''
  if (/^\d+(x\d+)+$/i.test(sizeToken)) {
    return { rank, dimsText: `[${sizeToken.replace(/x/gi, '×')}]` }
  }
  return { rank }
}
