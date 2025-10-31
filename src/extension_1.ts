import * as vscode from 'vscode';

export function activate(context: vscode.ExtensionContext) {
  const selector: vscode.DocumentSelector = [
    { language: 'typescript', scheme: 'file' },
    { language: 'typescriptreact', scheme: 'file' },
    { language: 'javascript', scheme: 'file' },
    { language: 'javascriptreact', scheme: 'file' }
  ];

  const provider = new DemoInlayHintsProvider();
  context.subscriptions.push(
    vscode.languages.registerInlayHintsProvider(selector, provider)
  );
}

export function deactivate() { }

class DemoInlayHintsProvider implements vscode.InlayHintsProvider {
  onDidChangeInlayHints?: vscode.Event<void> | undefined;

  provideInlayHints(
    document: vscode.TextDocument,
    range: vscode.Range,
    _token: vscode.CancellationToken
  ): vscode.ProviderResult<vscode.InlayHint[]> {
    const config = vscode.workspace.getConfiguration('inlayHintsDemo');
    const useEmoji = config.get<boolean>('enableEmoji', true);

    const hints: vscode.InlayHint[] = [];
    const text = document.getText(range);
    const startLine = range.start.line;

    // 一个非常简化的示例：匹配未显式标注类型的变量初始化
    // const foo = 1       -> : number
    // let s = 'hello'     -> : string
    // var ok = true       -> : boolean
    // （注意：这只是演示，真实场景应依赖语言服务的语义分析。）
    const varDeclRegex =
      /(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*([^;\n]+)/g;

    // 按行扫描，计算位置信息
    const lines = text.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const lineText = lines[i];
      let match: RegExpExecArray | null;
      varDeclRegex.lastIndex = 0;

      while ((match = varDeclRegex.exec(lineText)) !== null) {
        const varName = match[1];
        const rhs = match[2].trim();

        const typeLabel = inferTypeLabel(rhs);
        if (!typeLabel) continue;

        // 计算插入位置：变量名之后
        const varNameIndex = lineText.indexOf(varName, match.index);
        if (varNameIndex === -1) continue;

        const position = new vscode.Position(
          startLine + i,
          varNameIndex + varName.length
        );

        const label = useEmoji ? ` 🔹: ${typeLabel}` : `: ${typeLabel}`;
        const hint = new vscode.InlayHint(position, label, vscode.InlayHintKind.Type);

        // 给 label 增加 tooltip 与可点击的命令（可选）
        hint.tooltip = `Demo hint — inferred as '${typeLabel}' (regex-based)`;
        // 也可以使用 InlayHintLabelPart 提供更细粒度控制：
        // hint.label = [new vscode.InlayHintLabelPart('🔹'), new vscode.InlayHintLabelPart(`: ${typeLabel}`)];

        hints.push(hint);
      }
    }

    return hints;
  }
}

function inferTypeLabel(rhs: string): string | null {
  // 非常粗糙的演示推断
  if (/^(['"]).*\1$/.test(rhs)) return 'string';
  if (/^(true|false)$/.test(rhs)) return 'boolean';
  if (/^-?\d+(\.\d+)?$/.test(rhs)) return 'number';
  if (/^\[.*\]$/.test(rhs)) return 'array';
  if (/^{.*}$/.test(rhs)) return 'object';
  if (/^async\s*\(/.test(rhs) || /^\(.*\)\s*=>\s*/.test(rhs) || /^function\b/.test(rhs)) return 'function';
  return null;
}
