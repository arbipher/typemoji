// === emoji 风格 ===
const v_vec = [1, 2, 3]
const c_colvec = [1, 2, 3]
const M_tensor2h = [[1, 2, 3], [4, 5, 6]]

// dummy tensor ops (just no-op functions)
function dot(a: any, b: any) { return null }
function matmul(a: any, b: any) { return null }
function outer(a: any, b: any) { return null }
function concat(a: any, b: any) { return null }
function cross(a: any, b: any) { return null }

// 结果变量标注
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