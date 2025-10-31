
## Run

```console
# run once
npm install

# run once and each time you change the code
npm run compile
```

In VS Code, open `src/extension.ts` and press `F5` and choose `VScode Extension Development` to open a new window with the extension loaded.

Open `examples.foo.ts` to see the result. It should look like this:

![Typemoji](preview.png)

## About

It's a 2h project for fun to play with ChatGPT 5. I'm not clear whether or which emoji, unicode, or ligatures are better choices. It seems to be easy to adapt for yet another DSL but I am not clear how to integrate it with existing language servers like for OCaml or Python. Happy to chat for ideas and fun!