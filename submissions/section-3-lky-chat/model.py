"""Local, greedy generation from the public Qwen instruction model."""
from ingest import DATA

MODEL = "Qwen/Qwen2.5-1.5B-Instruct"
REVISION = "989aa7980e4cf806f80c7fef2b1adb7bc71aa306"


class LocalModel:
    def __init__(self):
        path = DATA / "model"
        local_model = (path / "model.safetensors").is_file()
        model_source = path if local_model else MODEL
        source_options = (
            {"local_files_only": True}
            if local_model
            else {"revision": REVISION}
        )
        import torch
        from transformers import AutoModelForCausalLM, AutoTokenizer

        self.torch = torch
        self.tokenizer = AutoTokenizer.from_pretrained(model_source, **source_options)
        device = "cuda" if torch.cuda.is_available() else "cpu"
        dtype = torch.float16 if device == "cuda" else torch.float32
        self.model = AutoModelForCausalLM.from_pretrained(
            model_source, use_safetensors=True, torch_dtype=dtype, **source_options
        ).to(device).eval()

    def inputs(self, system, payload, prefix=""):
        messages = [{"role": "system", "content": system}, {"role": "user", "content": payload}]
        prompt = self.tokenizer.apply_chat_template(messages, tokenize=False, add_generation_prompt=True)
        return self.tokenizer(prompt + prefix, return_tensors="pt").to(self.model.device)

    def support_margin(self, system, payload):
        # Both labels are single tokens in the pinned tokenizer. The difference
        # ranks candidates on the same scale without treating it as a probability.
        yes, no = [self.tokenizer.convert_tokens_to_ids(label) for label in ("Yes", "No")]
        inputs = self.inputs(system, payload)
        with self.torch.inference_mode():
            logits = self.model(**inputs).logits[0, -1]
        return (logits[yes] - logits[no]).item()

    def __call__(self, system, payload, max_tokens):
        prefix = "I"
        inputs = self.inputs(system, payload, prefix)
        with self.torch.inference_mode():
            result = self.model.generate(**inputs, do_sample=False, max_new_tokens=max_tokens,
                                         temperature=1.0, top_p=1.0, top_k=50,
                                         pad_token_id=self.tokenizer.eos_token_id)
        new_tokens = result[0, inputs.input_ids.shape[1]:]
        if len(new_tokens) == max_tokens and new_tokens[-1].item() != self.tokenizer.eos_token_id:
            return ""
        return (prefix + self.tokenizer.decode(new_tokens, skip_special_tokens=True)).strip()
