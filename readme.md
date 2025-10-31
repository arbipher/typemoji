
## Run

```console
# run once
npm install

# run once and each time you change the code
npm run compile
```

In VS Code, open `src/extension.ts` and press `F5` and choose `VScode Extension Development` to open a new window with the extension loaded.

Open `examples/foo.ts` to see the result. 

When the original code is:

```ts
const A_pt = dot(v_vec, c_colvec)     // 结果：标量
const B_tensor2 = dot(c_colvec, v_vec) // 结果：矩阵
const C_tensor2h = matmul(M_tensor2h, B_tensor2)
const D_tensor3 = outer(v_vec, c_colvec)
const E_tensor2v = concat(c_colvec, c_colvec)
const F_vec = cross(v_vec, v_vec)


// === unicode 风格 ===
const v_vec_u = [1, 2, 3]
const c_colvec_u = [1, 2, 3]
const M_tensor2h_u = [[1, 2, 3], [4, 5, 6]]

const A_pt_u = dot(v_vec_u, c_colvec_u)
const B_tensor2_u = dot(c_colvec_u, v_vec_u)
const C_tensor2h_u = matmul(M_tensor2h_u, B_tensor2_u)
const D_tensor3_u = outer(v_vec_u, c_colvec_u)
const E_tensor2v_u = concat(c_colvec_u, c_colvec_u)
const F_vec_u = cross(v_vec_u, v_vec_u)
```

The result with **inlay hints** is:

![Typemoji](preview.png)

## About

It's a 2h project for fun to play with ChatGPT 5. I'm not clear whether or which emoji, unicode, or ligatures are better choices. It seems to be easy to adapt for yet another DSL but I am not clear how to integrate it with existing language servers like for OCaml or Python. Happy to chat for ideas and fun!