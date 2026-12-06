# Decision: CSS Modules start in Task 11

Date: 2026-12-06. Decided by: repo owner.

The plan's Global Constraints said component styles are co-located CSS Modules starting in Task 20, and that new styles go in `App.css` until then. New components from Task 11 on use co-located `<Name>.module.css` files. Styles that exist before Task 20 stay in `App.css` until Task 20 moves them and deletes the file.

The owner's words, when asked to choose between keeping CSS Modules in the Task 11 PR and moving its styles into `App.css`: "For task 11, I want to implement CSS module now."
