# 第 0-1 章 Python 速成：从 Kotlin/Java 到能跑的 Agent 脚本

---

**本章课程目标**

- 能在本机用 `uv` 或 `venv` 建好隔离环境、安装依赖、运行脚本，不再被“解释器到底是哪个”卡住。
- 掌握读 AI 示例代码时最高频的语法：缩进、`list/dict/tuple/set`、切片、推导式、函数参数、类与 `dataclass`、异常、JSON。
- 能独立写出“读入评论数据 → 调用模型或用规则兜底 → 统计结果 → 写出 JSON”的完整命令行脚本。
- 能从下往上读懂一段 Python 报错（traceback），知道先看哪一行。
- 为后续章节的数值计算、模型调用，以及框架章节的 LangChain/LangGraph 代码扫清语法障碍。

**学习建议**

- 你已经会 Kotlin/Java，本章不解释“什么是变量、什么是循环”，只讲 **Python 和 JVM 不一样、容易让你写错**的地方。
- 先独立跑通 1.4 和第 11 节。中间的短代码有些沿用上一段变量，有些故意演示异常，按小节练习即可。
- 涉及第三方库（如 `openai`）的段落会明确给出安装命令；没装也不影响你学习语法，核心逻辑全部用标准库完成。
- 不要试图一次背完。把本章当成字典：先通读跑通，后面写项目时回来查对应小节。

---

## 1、先把“代码在哪跑、依赖装到哪”搞清楚

### 1.1 解释器、版本与虚拟环境

Python 是解释型语言。你在终端敲 `python3 script.py` 时，是某个具体的 `python3` 可执行文件在逐行执行脚本。一台机器上可能同时有系统自带的 Python、Homebrew 装的 Python、项目要求的 3.10，所以“终端里的 python”和“IDE 选的解释器”不是同一个，是新手最常见的环境问题根源。

建议用 Python 3.11 或 3.12，在一个空目录里练习。示例中的 `list[str]` 和 `str | None` 等写法按 Python 3.10 及以上版本讲解。第 1 到 9 节的基础练习和第 11 节的综合脚本都可以离线完成。第 10 节接入真实模型时才需要服务地址、凭据和相应的依赖，调用可能产生费用。

虚拟环境给每个项目单独的包安装目录。两个项目即便都导入 `requests`，也可以各用自己的版本。下面两组命令按系统选一组，在练习目录中运行。

**macOS 或 Linux**

```bash
python3 --version
python3 -m venv .venv
source .venv/bin/activate
```

**Windows PowerShell**

```powershell
py --version
py -m venv .venv
.\.venv\Scripts\Activate.ps1
```

接着在同一个终端检查路径。输出应指向刚创建的 `.venv`。如果 IDE 里仍然报缺包，也在 IDE 里打印 `sys.executable`，对照两条路径。

```bash
python -c "import sys; print(sys.executable)"
python -m pip --version
```

执行 `deactivate` 可以退出。重新打开终端时，只需再次激活，已有的包会保留。

注意两个细节：

1. 激活后用 `python -m pip install xxx`，而不是裸 `pip install xxx`。`python -m pip` 能保证“装包的 pip”和“当前运行的 python”是同一个环境，避免机器上多个 Python 时装错地方。
2. `.venv/` 目录不要提交到 Git，应写进 `.gitignore`。它可以随时用依赖清单重建。

依赖清单通常是 `requirements.txt`：

```text
requests==2.32.3
openai==1.59.0
```

别人拿到项目后：

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
```

### 1.2 用 uv：更快的一体化工具

`uv` 是近年流行的 Python 包与环境管理工具（Rust 实现，速度快很多），一个工具覆盖了“装 Python 版本、建虚拟环境、装依赖、锁版本、跑脚本”。如果你愿意用新工具，推荐直接用它；不用也完全不影响后续学习。

```bash
# 安装 uv（macOS / Linux）
curl -LsSf https://astral.sh/uv/install.sh | sh

# 在已有 uv 项目中使用下面的命令。新建练习项目可先执行 uv init --bare
# 在项目里按 pyproject.toml / .python-version 自动准备环境并运行
uv run python script.py

# 不手动建环境，临时带一个包跑一段代码（不写入项目依赖），适合做实验
uv run --with requests python -c "import requests; print(requests.__version__)"

# 添加运行时依赖（会更新 pyproject.toml 和锁文件 uv.lock）
uv add openai

# 按锁文件还原依赖
uv sync
```

第 0-3 章做数值实验时，会用 `uv run --with numpy python ...` 临时引入 `numpy`，这样不需要污染你的全局环境。

### 1.3 三种运行 Python 的方式

```bash
# 方式一：运行一个 .py 文件（最常用）
python3 hello.py

# 方式二：交互式 REPL，输入一行执行一行，适合试语法
python3
>>> 1 + 1
2
>>> exit()

# 方式三：-c 直接执行一段字符串，适合快速验证
python3 -c "print(sum([1, 2, 3]))"
```

在 VS Code / PyCharm 里，则需要手动选择解释器为项目的 `.venv/bin/python`，否则 IDE 里能跳转的包和终端里运行的环境可能不一致。

### 1.4 第一个脚本：评论分类的最小雏形

```mermaid
flowchart LR
    A["读入评论"] --> B["清洗文本"]
    B --> C["规则/模型分类"]
    C --> D["累计标签计数"]
    D --> E["输出结果或转人工"]
```

新建 `classify_demo.py`：

```python
def classify(text: str) -> str:
    """根据关键词给一条用户评论打标签。"""
    if any(word in text for word in ("退款", "退货", "钱没到")):
        return "售后"
    if any(word in text for word in ("卡顿", "崩溃", "打不开", "报错")):
        return "故障"
    return "其他"

comments = [
    "付款后退款一直没到账",
    "App 一打开就崩溃",
    "界面挺好看的",
]

for c in comments:
    print(c, "=>", classify(c))
```

运行：

```bash
python classify_demo.py
```

输出：

```text
付款后退款一直没到账 => 售后
App 一打开就崩溃 => 故障
界面挺好看的 => 其他
```

这就是后面所有 Agent 脚本的雏形：**输入一批数据 → 一个处理函数（规则或模型）→ 输出结构化结果**。接下来逐块补齐你写复杂脚本所需的语法。

---

## 2、变量、类型与字符串

### 2.1 缩进就是代码块，没有花括号

Python 用缩进而非 `{}` 表示代码块，同一代码块的缩进必须一致（约定 4 个空格）。冒号 `:` 用来开启一个块，出现在 `if/for/while/def/class/with/try` 等语句末尾。

```python
score = 75
if score >= 60:
    print("及格")
    print("继续保持")
else:
    print("补考")
```

不要混用 Tab 和空格，否则会报 `IndentationError`。编辑器里建议开启“用空格替代 Tab”。

### 2.2 变量不需要声明类型，但对象有类型

```python
x = 10          # int
x = "hello"     # 同一个变量可以指向另一种类型的对象，Python 不限制重新赋值的类型
print(type(x))  # <class 'str'>
```

这和 Kotlin 的 `var x: Int = 10` 不同：Python 变量更像“贴在对象上的标签”，而不是一块固定类型的内存。判断类型用 `isinstance`，它能正确处理继承关系：

```python
value = 3.14
print(isinstance(value, (int, float)))  # True
```

### 2.3 数字运算的几个坑

```python
print(7 / 2)    # 3.5   ：单斜杠 / 永远返回 float，即使能整除
print(7 // 2)   # 3     ：整除（向下取整）
print(7 % 2)    # 1     ：取余
print(2 ** 10)  # 1024  ：幂运算
```

浮点数有精度问题，和 Kotlin/Java 的 `double` 完全一样：

```python
print(0.1 + 0.2)  # 0.30000000000000004
```

涉及金额比较时不要直接用 `==` 判断两个 float 是否相等，应使用 `decimal.Decimal`，或把金额转成“分”用整数计算。

### 2.4 字符串与 f-string

Python 字符串可以用单引号或双引号，二者等价；三引号用于多行文本。

```python
name = "订单001"
amount = 128.5
count = 2

# f-string：字符串前加 f，用 {} 嵌入表达式
print(f"{name} 金额 {amount:.2f} 元，共 {count} 件")
# 订单001 金额 128.50 元，共 2 件

# {x=} 可以同时打印变量名和值，调试时很方便
print(f"{amount=}, {count=}")
# amount=128.5, count=2
```

常用字符串方法（原字符串保持不变，`split` 返回列表，`in` 返回布尔值）：

```python
s = "  Hello, Python  "
s.strip()          # 'Hello, Python' 去首尾空白
s.lower()          # '  hello, python  '
s.replace("Python", "Agent")
"a,b,c".split(",") # ['a', 'b', 'c']
",".join(["a", "b"])  # 'a,b'，注意 join 是分隔符字符串的方法
# "退款".in "订单退款成功"  # 语法错误，成员判断是 in
"退款" in "订单退款成功"  # True
```

### 2.5 布尔运算与链式比较

Python 的逻辑运算符是英文单词 `and / or / not`，不是 `&& / || / !`。

```python
age = 25
vip = True

if 18 <= age < 60 and vip:   # 支持数学里的链式比较，等价于 age>=18 and age<60
    print("会员有效")
```

`and/or` 有短路效果，并且返回的是参与运算的某个原始对象，而不一定是布尔值：

```python
nickname = "" or "匿名用户"   # 空字符串为假，or 返回右边
print(nickname)              # 匿名用户

name = None
display = name if name else "未命名"   # 三元表达式：值A if 条件 else 值B
```

常见“假值”：`None`、`False`、`0`、`0.0`、空字符串 `""`、空容器 `[] {} () set()`。判断容器是否为空直接 `if items:`，不要写 `if len(items) == 0:`。

### 2.6 None 与判空

`None` 是 Python 的“空”，类似 Java 的 `null`，但它是一个单例对象。判断是否为 `None` 用 `is None` / `is not None`，而不是 `== None`：

```python
result = None
if result is None:
    print("还没有结果")
```

`is` 比较的是“是不是同一个对象”（身份），`==` 比较的是“值是否相等”。判断 `None` 时按规范用 `is`。

---

## 3、内置容器：用列表和字典组织评论数据

调用大模型接口返回的 JSON，在 Python 里就是 `dict` 套 `list`；一批文本块就是 `list[str]`；去重标签用 `set`。这一节务必练熟。

### 3.1 列表 list：可变有序序列

类似 Kotlin 的 `MutableList` / Java 的 `ArrayList`。

```python
tags = ["售后", "故障"]
tags.append("咨询")        # 末尾追加
tags.insert(0, "紧急")    # 指定位置插入
tags.extend(["投诉", "建议"])  # 批量追加另一个序列
tags.remove("建议")       # 按值删除第一个匹配项
last = tags.pop()         # 弹出末尾元素并返回
print(tags[0])            # 按下标访问，支持负数：-1 是最后一个
print(len(tags))          # 长度
```

### 3.2 切片：`[start:stop:step]`

切片用来取一段序列，**左闭右开**，省略起止表示取到边界。字符串、元组也支持。

```python
nums = [0, 1, 2, 3, 4, 5]

nums[1:4]   # [1, 2, 3]，取下标 1、2、3
nums[:3]    # [0, 1, 2]
nums[3:]    # [3, 4, 5]
nums[-2:]   # [4, 5]，最后两个
nums[::2]   # [0, 2, 4]，步长 2
nums[::-1]  # [5, 4, 3, 2, 1, 0]，反转
```

切片是“复制”出一个新列表，不会越界报错：`nums[100:200]` 返回 `[]`。

### 3.3 元组 tuple：不可变有序序列

类似 Kotlin 的 `val List`（只读语义），但元组的不可变是更强的“创建后不能增删改”。常用于表示一条固定结构的记录，或函数返回多个值。

```python
point = (3, 4)
x, y = point          # 解包
print(x, y)           # 3 4

def min_max(values):
    return min(values), max(values)   # 其实返回一个元组

lo, hi = min_max([3, 1, 8, 2])
```

只有一个元素的元组必须加逗号：`(1,)`，而 `(1)` 只是整数 `1`。

### 3.4 字典 dict：接口响应的主体

类似 Kotlin 的 `MutableMap<String, Any>`，键值对，键通常是字符串。

```python
resp = {
    "code": 0,
    "message": "ok",
    "data": {
        "choices": [
            {"message": {"role": "assistant", "content": "已为你登记退款"}}
        ]
    },
}

# 取值：方括号在键不存在时抛 KeyError
print(resp["code"])  # 0

# get：键不存在时返回 None 或指定默认值，不报错
print(resp.get("usage"))            # None
print(resp.get("usage", {}))        # {}

# 键存在但值为 null 时，get 的默认值不会生效
data = resp.get("data")
choices = data.get("choices") if isinstance(data, dict) else None
if isinstance(choices, list) and choices and isinstance(choices[0], dict):
    message = choices[0].get("message")
    if isinstance(message, dict):
        print(message.get("content"))
```

遍历字典：

```python
scores = {"售后": 12, "故障": 8, "咨询": 5}

for key in scores:                 # 直接遍历得到键
    print(key, scores[key])

for k, v in scores.items():         # 同时取键和值，最常用
    print(f"{k}: {v}")

print(scores.keys())               # 所有键
print(scores.values())             # 所有值
```

新增/合并：

```python
scores["投诉"] = 3                 # 新增或覆盖
scores.setdefault("建议", 0)       # 键不存在才设默认值，存在则保留原值

extra = {"售后": 20, "其他": 1}
merged = {**scores, **extra}       # 展开合并，同名键以后面的为准
# Python 3.9+ 也可以用 scores | extra
```

### 3.5 集合 set：去重与集合运算

类似 Kotlin 的 `MutableSet`，元素不重复、无序，适合去重和交集并集。

```python
a = {"退款", "故障", "咨询"}
b = {"故障", "投诉"}

a & b   # {'故障'}          交集
a | b   # {'退款','故障','咨询','投诉'}  并集
a - b   # {'退款','咨询'}    差集
len(set(["退款", "退款", "故障"]))  # 2，列表去重
```

### 3.6 推导式：一行完成变换和过滤

推导式是 Python 最具代表性的语法，用来从一个序列生成新列表/字典/集合，相当于 Kotlin 的 `map/filter` 链式调用，但更紧凑。

```python
comments = ["退款未到账", "App 崩溃", "界面好看"]

# [表达式 for 变量 in 可迭代对象 if 条件]
lengths = [len(c) for c in comments]
# [5, 5, 4]

bad = [c for c in comments if any(w in c for w in ("退款", "崩溃"))]
# ['退款未到账', 'App 崩溃']

upper_map = {c: len(c) for c in comments}   # 字典推导式
unique_len = {len(c) for c in comments}     # 集合推导式
```

它等价于普通循环：

```python
lengths = []
for c in comments:
    lengths.append(len(c))
```

如果变换逻辑复杂、有副作用或异常处理，不要硬塞进一行推导式，普通 for 循环更易读。

### 3.7 解包、enumerate 与 zip

```python
tags = ["售后", "故障", "咨询"]

# enumerate 同时拿下标和元素，下标默认从 0 开始，可指定 start=1
for i, tag in enumerate(tags, start=1):
    print(i, tag)

names = ["退款", "崩溃", "咨询"]
counts = [12, 8, 5]

# zip 把多个序列按位置配对
for name, count in zip(names, counts):
    print(f"{name}: {count}")

# 解包：* 收集剩余元素
first, *rest = [1, 2, 3, 4]   # first=1, rest=[2,3,4]
```

### 3.8 引用、可变对象与深浅拷贝

Python 变量更像贴在对象上的标签，赋值不会自动复制对象。对 `list/dict/set` 这类可变对象，多个变量可能指向同一份数据，这是从 Kotlin/Java 切过来最容易踩的坑之一。

```python
import copy

a = [[1, 2], [3]]
b = a                  # b 和 a 指向同一个列表
c = a.copy()           # 浅拷贝：复制了外层列表，内层列表仍共享
d = copy.deepcopy(a)   # 深拷贝：递归复制所有层级，完全独立

a[0].append(99)

print(a)  # [[1, 2, 99], [3]]
print(b)  # [[1, 2, 99], [3]]   —— b 跟着变，因为是同一个对象
print(c)  # [[1, 2, 99], [3]]   —— 外层是新的，但内层 [1,2] 仍和 a[0] 共享
print(d)  # [[1, 2], [3]]       —— 深拷贝不受影响
```

三种“复制”的区别：

| 写法 | 复制深度 | 适用场景 |
| --- | --- | --- |
| `b = a` | 不复制，只是多一个引用 | 就想给同一对象起别名 |
| `a.copy()` / `a[:]` / `list(a)` | 浅拷贝，只复制最外层 | 扁平列表、一层字典，最常用 |
| `copy.deepcopy(a)` | 递归复制全部嵌套对象 | 嵌套结构且需要彻底隔离 |

函数传参同理：把列表传进函数后，如果函数内部 `append` 或修改元素，调用方的原列表也会变。除非“原地修改入参”是明确设计（例如往一个结果收集器里追加数据），否则在函数内修改前先 `items = items.copy()`，避免产生难以追踪的副作用。

---

## 4、控制流：if、for、while

```python
# 条件分支：elif 不是 else if
label = "售后"
if label == "售后":
    priority = "高"
elif label == "故障":
    priority = "紧急"
else:
    priority = "普通"
```

`for` 直接遍历可迭代对象，而不是像 C 风格那样操作下标：

```python
for c in comments:
    print(c)

# 需要数字循环时用 range
for i in range(3):       # 0,1,2（左闭右开）
    print(i)

for i in range(0, 10, 2):  # 0,2,4,6,8
    print(i)
```

`while`、`break`、`continue` 语义和 Kotlin 一致：

```python
retries = 0
while retries < 3:
    retries += 1
    if retries == 1:
        continue   # 跳过本次剩余逻辑
    if retries == 2:
        break      # 跳出循环
```

Python 的循环可以带一个 `else` 子句：循环正常结束（没有被 `break`）时执行。这个语法容易让人困惑，知道即可，实际开发中更推荐用一个布尔标志位表达“是否找到”。

Python 3.10+ 支持类似 `when` 的 `match/case`，处理多分支结构时可用：

```python
match label:
    case "售后" | "投诉":
        action = "转人工"
    case "故障":
        action = "派技术"
    case _:
        action = "自动回复"
```

---

## 5、函数：看懂框架源码的关键

### 5.1 定义、返回值与默认参数

```python
def classify(text: str, strict: bool = False) -> str:
    """根据关键词分类。strict=True 时未命中直接标记为待人工。"""
    if "退款" in text:
        return "售后"
    if strict:
        return "待人工"
    return "其他"

classify("退款没到账")                 # 售后
classify("随便聊聊", strict=True)      # 待人工
classify(text="崩溃", strict=False)    # 也可以用关键字参数，顺序可换
```

没有写 `return` 的函数默认返回 `None`。参数可以按位置传，也可以按 `参数名=值` 传；调用框架函数时大量使用关键字参数，能显著提高可读性。

### 5.2 可变默认参数陷阱（高频面试与真实 bug）

默认参数在函数定义时只创建一次。如果默认值是 `list/dict/set` 这类可变对象，多次调用会共享同一个对象，数据会“累积”：

```python
# 错误写法
def add_tag(tag, bucket=[]):
    bucket.append(tag)
    return bucket

print(add_tag("退款"))  # ['退款']
print(add_tag("崩溃"))  # ['退款', '崩溃']  —— 第二次调用竟然带着上次的数据
```

正确做法是用 `None` 作哨兵，在函数内部新建容器：

```python
def add_tag(tag, bucket=None):
    if bucket is None:
        bucket = []
    bucket.append(tag)
    return bucket
```

### 5.3 `*args` 与 `**kwargs`：收集任意参数

读框架源码（LangChain、OpenAI SDK）时经常看到这两个名字。`*args` 收集多余的位置参数为元组，`**kwargs` 收集多余的关键字参数为字典：

```python
def call_model(prompt, *args, **kwargs):
    print("prompt:", prompt)
    print("额外位置参数:", args)
    print("额外关键字参数:", kwargs)

call_model("你好", "gpt-x", temperature=0.2, timeout=30)
# prompt: 你好
# 额外位置参数: ('gpt-x',)
# 额外关键字参数: {'temperature': 0.2, 'timeout': 30}
```

反过来，调用时也可以用 `*` 和 `**` 把列表/字典展开成参数：

```python
def greet(a, b, c):
    return f"{a}-{b}-{c}"

parts = ["x", "y", "z"]
opts = {"a": 1, "b": 2, "c": 3}

greet(*parts)       # 'x-y-z'
greet(**opts)       # '1-2-3'
```

这就是为什么框架能把一组配置原样透传给底层客户端。

### 5.4 lambda 匿名函数

`lambda` 是只能写一个表达式的匿名小函数，常用于排序的 `key`：

```python
items = [
    {"text": "退款", "score": 0.8},
    {"text": "故障", "score": 0.3},
    {"text": "咨询", "score": 0.9},
]

items.sort(key=lambda o: o["score"], reverse=True)
print([o["text"] for o in items])  # ['咨询', '退款', '故障']
```

它等价于定义一个普通函数：

```python
def score_of(o):
    return o["score"]

items.sort(key=score_of, reverse=True)
```

逻辑一旦超过一个表达式，就应该用具名函数，不要写复杂的 lambda。

### 5.5 类型注解：给人和工具看，运行时不强制

Python 的类型注解类似 Kotlin 的类型声明，但**默认不会在运行时检查**，主要供 IDE 补全、静态检查工具（mypy）和框架（如 Pydantic）使用。

```python
def top_k(scores: dict[str, float], k: int = 3) -> list[str]:
    ordered = sorted(scores, key=scores.get, reverse=True)
    return ordered[:k]
```

常用注解：

```python
name: str
count: int
ratio: float
enabled: bool
tags: list[str]                 # Python 3.9+ 可直接用 list
mapping: dict[str, int]
maybe: str | None = None        # Python 3.10+；旧版本写 Optional[str]

from typing import Callable
Handler = Callable[[str, int], str]   # 参数为 (str,int)、返回 str 的函数类型
```

### 5.6 函数是一等公民

函数可以像普通值一样赋值、作为参数传递、作为返回值。这是理解“回调”“装饰器”“策略模式”的基础：

```python
def rule_refund(text):
    return "售后" if "退款" in text else None

def rule_crash(text):
    return "故障" if "崩溃" in text else None

def classify_with(rules, text):
    for rule in rules:
        label = rule(text)
        if label is not None:
            return label
    return "其他"

print(classify_with([rule_refund, rule_crash], "App 崩溃了"))  # 故障
```

这里 `classify_with` 不关心具体规则，只负责按顺序调用，新增分类规则时不用改主流程，这和 Kotlin 里传函数类型参数是一回事。

---

## 6、用类和数据类组织一条记录

### 6.1 类、`__init__` 与 `self`

当一条评论既有数据又有行为时，用类。`__init__` 是构造初始化方法，`self` 相当于 Kotlin/Java 里的 `this`，但必须作为每个实例方法的第一个参数显式写出。

```python
class Comment:
    def __init__(self, text: str, source: str = "app"):
        self.text = text
        self.source = source
        self.label = None

    def mark(self, label: str) -> None:
        self.label = label

    def is_labeled(self) -> bool:
        return self.label is not None

c = Comment("退款没到账", source="web")
c.mark("售后")
print(c.text, c.label, c.is_labeled())  # 退款没到账 售后 True
```

### 6.2 常用魔术方法

双下划线开头结尾的方法（dunder methods）定义了对象在 `print`、`len`、`==` 等操作下的行为。

```python
class Comment:
    def __init__(self, text, label=None):
        self.text = text
        self.label = label

    def __repr__(self):
        # 调试时打印对象的表示，类似 toString
        return f"Comment(text={self.text!r}, label={self.label!r})"

    def __len__(self):
        return len(self.text)

    def __eq__(self, other):
        return self.text == other.text and self.label == other.label

print(Comment("退款", "售后"))  # Comment(text='退款', label='售后')
print(len(Comment("退款")))     # 2
```

### 6.3 `dataclass`：少写构造样板

如果类主要用来装数据（类似 Kotlin `data class`），用标准库 `dataclasses`，自动生成 `__init__`、`__repr__`、`__eq__`：

```python
from dataclasses import dataclass, field

@dataclass
class ClassificationResult:
    text: str
    label: str
    confidence: float = 0.0
    reasons: list[str] = field(default_factory=list)  # 可变默认值用 field

r = ClassificationResult("退款未到账", "售后", 0.92, ["命中关键词:退款"])
print(r)
# ClassificationResult(text='退款未到账', label='售后', confidence=0.92, reasons=['命中关键词:退款'])
```

注意可变字段同样不能直接写 `reasons: list = []`，要用 `field(default_factory=list)`，原因和 5.2 的默认参数陷阱相同。

### 6.4 继承：知道怎么写即可

Agent 应用开发中自定义类的继承层级通常很浅，了解基本语法即可：

```python
class PaidComment(Comment):
    def __init__(self, text, order_id):
        super().__init__(text)   # 调用父类初始化
        self.order_id = order_id
```

`super()` 用来调用父类方法。框架里更常见的是“实现某个接口/继承某个基类并重写方法”（如自定义 Tool、自定义 Retriever），到时照框架文档重写指定方法即可。

---

## 7、模块、包与项目结构

### 7.1 导入的几种写法

一个 `.py` 文件就是一个模块（module），一个包含多个 `.py` 的目录就是包（package）。

```python
import json                 # 导入整个标准库模块，用 json.loads 调用
import numpy as np          # 起别名，社区约定俗成（numpy→np、pandas→pd）
from pathlib import Path    # 只导入某个对象
from collections import Counter, defaultdict
```

不要写 `from module import *` 把所有名字倒进来，会造成命名冲突且看不清来源。

### 7.2 `if __name__ == "__main__"`

每个 `.py` 文件都有内置变量 `__name__`。直接运行这个文件时它等于 `"__main__"`；被别的文件 `import` 时它等于模块名。因此下面的写法保证“只有直接运行时才执行测试/启动逻辑，被导入时只暴露函数和类”：

```python
def main():
    print("脚本启动")

if __name__ == "__main__":
    main()
```

### 7.3 一个 Agent 小项目的常见结构

不需要一开始就上复杂分层，下面这种扁平结构足够支撑大多数脚本和小服务：

```text
comment_agent/
├── .venv/
├── .env                  # 密钥，不提交 Git
├── .gitignore
├── requirements.txt
├── README.md
├── data/
│   ├── comments.json
│   └── result.json
└── src/
    ├── __init__.py
    ├── classify.py       # 分类逻辑
    ├── llm.py            # 模型调用封装
    └── main.py           # 入口
```

跨文件导入时，建议从项目根目录用 `python -m src.main` 的模块方式运行，而不是 `python src/main.py`。后者会把 `src/` 当作脚本目录，导致 `from src.classify import ...` 这类绝对导入失败。

### 7.4 循环导入

循环导入本身未必报错。若 `a.py` 正在加载 `b.py`，而 `b.py` 此时要从 `a.py` 导入尚未定义的名字，就可能报 `ImportError: cannot import name ...`。解决思路是把两边共享的类型/常量抽到第三个模块，或把其中一个导入移到函数内部（延迟导入）。

---

## 8、异常、文件与 JSON

### 8.1 捕获具体异常，而不是一把梭

```mermaid
flowchart TD
    T["执行可能出错的代码"] --> Q{"发生异常？"}
    Q -->|"否"| OK["继续主流程"]
    Q -->|"是"| K{"异常类型"}
    K -->|"可重试的临时错误"| R["退避后有限重试"]
    K -->|"参数/数据错误"| V["记录并跳过或修正输入"]
    K -->|"其他未预期错误"| L["记录 traceback 并兜底"]
```

```python
try:
    score = int(user_input)
    result = 100 / score
except ValueError:
    print("输入不是整数")
except ZeroDivisionError:
    print("分数不能为 0")
except Exception as e:
    # 兜底：记录未知异常，但不要静默吞掉
    print(f"未预期的错误: {type(e).__name__}: {e}")
    raise
else:
    print("没有异常时执行")
finally:
    print("无论是否异常都执行，常用于释放资源")
```

要点：

- `except Exception` 要放在具体异常之后；裸 `except:` 连 `KeyboardInterrupt` 都会抓住，不建议。
- 捕获后至少记录或返回明确错误，不要写个空的 `except: pass` 把问题藏起来，否则线上只会看到“结果不对”而没有任何线索。
- 可以主动 `raise ValueError("score 必须在 0~100")` 抛出异常；自定义业务异常继承 `Exception` 即可。

### 8.2 读写文件统一用 `with`

`with` 会在代码块结束后自动关闭文件，即使中途抛异常也会关闭，类似 Kotlin 的 `use`。

```python
from pathlib import Path

path = Path("data/comments.txt")

# 读：显式 encoding="utf-8"，避免 Windows 默认 GBK 导致中文乱码
text = path.read_text(encoding="utf-8")

# 写：write_text 默认覆盖；追加用 open(..., "a")
Path("data/out.txt").write_text("第一行\n", encoding="utf-8")

with open("data/out.txt", "a", encoding="utf-8") as f:
    f.write("第二行\n")
```

`pathlib.Path` 比手写字符串拼路径更好用，跨平台分隔符自动处理：

```python
data_dir = Path("data")
json_files = list(data_dir.glob("*.json"))   # 列出所有 json
target = data_dir / "result.json"            # 用 / 拼接路径
target.exists()
```

### 8.3 JSON：和接口数据打交道的核心

```python
import json

data = {"label": "售后", "score": 0.9, "tags": ["退款", "紧急"]}

# Python 对象 -> JSON 字符串；ensure_ascii=False 保留中文，indent 美化
s = json.dumps(data, ensure_ascii=False, indent=2)
print(s)

# JSON 字符串 -> Python 对象
obj = json.loads(s)
print(obj["label"])

# 直接读写 JSON 文件
Path("result.json").write_text(
    json.dumps(data, ensure_ascii=False, indent=2),
    encoding="utf-8",
)
loaded = json.loads(Path("result.json").read_text(encoding="utf-8"))
```

对应关系要记牢：JSON 的 `object` ↔ Python `dict`，`array` ↔ `list`，字符串/数字/`true/false/null` ↔ `str/int|float/True|False/None`。

如果 JSON 里有 `datetime`、`dataclass` 等不能直接序列化的对象，用 `asdict()` 展开数据类，并将其中的日期时间用 `isoformat()` 转成字符串，否则会报 `TypeError: Object of type ... is not JSON serializable`。

### 8.4 CSV：表格数据的轻量选择

```python
import csv

with open("data/comments.csv", newline="", encoding="utf-8-sig") as f:
    reader = csv.DictReader(f)        # 每行变成 {列名: 值}
    for row in reader:
        print(row["text"], row["label"])
```

`utf-8-sig` 能让 Excel 打开带 BOM 的 CSV 时中文不乱码。

---

## 9、标准库地图与读懂 traceback

### 9.1 先知道有哪些“现成轮子”

| 需求 | 标准库 | 典型用途 |
| --- | --- | --- |
| 路径/文件 | `pathlib`、`os`、`shutil` | 拼路径、遍历、复制删除 |
| 系统参数/环境变量 | `sys`、`os` | 命令行参数、`os.environ`、退出码 |
| 正则 | `re` | 提取订单号、手机号、清洗文本 |
| 日期时间 | `datetime`、`time` | 时间戳、格式化、耗时统计 |
| 计数/分组 | `collections` | `Counter` 计数、`defaultdict` 分组 |
| 迭代工具 | `itertools` | 分批、排列组合、链式拼接 |
| 随机/抽样 | `random` | 构造测试数据、随机抽样、固定种子复现 |
| 日志 | `logging` | 替代散落的 `print`，区分级别 |
| 命令行参数 | `argparse` | 给脚本加 `--input`、`--limit` |
| 并发 | `concurrent.futures`、`asyncio` | 线程池、异步调用 |
| 数据格式 | `json`、`csv`、`xml` | 读写常见格式 |
| 网络 | `urllib` | 不装第三方库时发简单 HTTP 请求 |

### 9.2 traceback 从下往上读

Python 报错时会打印一长串调用栈，**最下面一行才是错误类型和直接原因**，往上是调用链。例如：

```text
Traceback (most recent call last):
  File "main.py", line 12, in <module>
    run()
  File "main.py", line 8, in run
    label = resp["data"]["label"]
KeyError: 'label'
```

读法：

1. 看最后一行：`KeyError: 'label'`，说明字典里没有 `label` 这个键。
2. 往上找第一个属于你自己代码的文件和行号（这里是 `main.py:8`），点进去检查。
3. 中间属于第三方库的栈帧可以先忽略，绝大多数情况是你传入的数据或参数不对。

常见异常速查：

| 异常 | 含义 | 优先检查 |
| --- | --- | --- |
| `SyntaxError` / `IndentationError` | 语法/缩进错误 | 报错行附近的冒号、括号、空格 |
| `NameError` | 名字未定义 | 变量名拼写、是否漏导入、作用域 |
| `TypeError` | 类型不对 | 如 `None` 被当列表遍历、`str + int` |
| `KeyError` | 字典键不存在 | 用 `get` 或先判断键 |
| `IndexError` | 列表下标越界 | 空列表取 `[0]`、切片边界 |
| `ValueError` | 值不合法 | `int("abc")`、解包数量不匹配 |
| `AttributeError` | 对象没有该属性/方法 | 常见于 `None.xxx`，先确认上一步返回值 |
| `FileNotFoundError` | 文件路径不对 | 相对路径是相对“运行目录”而非脚本目录 |
| `json.JSONDecodeError` | JSON 格式非法 | 是否读到了 HTML 错误页/空文件/截断内容 |
| `ModuleNotFoundError` | 找不到包 | 是否装在当前 `.venv`、解释器是否选对 |

还有一类不属于上面任何异常、却极常见的问题：文件路径找不到。`open("data/a.json")` 中的相对路径是相对**运行命令时所在的工作目录**，而不是脚本文件所在目录，所以会出现“在 IDE 里能跑、换到终端或定时任务就报 `FileNotFoundError`”。要让路径相对脚本自身定位，可以借助 `__file__`：

```python
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent        # 当前脚本所在目录
data_path = BASE_DIR / "data" / "comments.json"   # 无论从哪个目录启动都指向同一文件
```

排查时先打印 `Path.cwd()` 和目标路径的 `.resolve()`，确认程序实际在找哪个绝对路径；要写入一个尚不存在的子目录前，先执行 `output_path.parent.mkdir(parents=True, exist_ok=True)` 把目录建好。

### 9.3 用 argparse 给脚本加命令行参数

写好的脚本不想每次改代码里的路径，可以用标准库 `argparse` 接收参数。把第 11 节入口改成：

```python
import argparse

def parse_args():
    parser = argparse.ArgumentParser(description="评论分类流水线")
    parser.add_argument("--input", default="comments.json", help="输入 JSON 路径")
    parser.add_argument("--output", default="result.json", help="输出 JSON 路径")
    return parser.parse_args()

if __name__ == "__main__":
    args = parse_args()
    base = Path.cwd()
    run(base / args.input, base / args.output)
```

于是可以这样运行：

```bash
python comment_pipeline.py --input comments.json --output result2.json
python comment_pipeline.py --help
```

参数都有 `default`，不带参数时行为和原来一致。`argparse` 还能自动生成 `--help`；如果参数类型不符（例如某个声明为 `type=int` 的参数传入了非数字），会直接打印错误和用法并以非零状态码退出，不用自己写校验。`--input` 这类以两个横杠开头的是可选参数；也可以定义位置参数（不带 `--`），按顺序传入。

### 9.4 用 logging 代替 print 排查问题

脚本变大后，满屏 `print` 无法按级别开关。标准库 `logging` 可以区分 `DEBUG/INFO/WARNING/ERROR`，并统一时间和格式：

```python
import logging

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(message)s",
)

logging.info("处理 %s 条评论，转人工 %s 条", 8, 4)
logging.warning("第 3 条评论缺少 source，已使用默认值")
logging.error("写入结果失败：磁盘空间不足")
```

输出（时间为运行时刻）：

```text
2026-12-14 17:10:00,123 INFO 处理 8 条评论，转人工 4 条
2026-12-14 17:10:00,124 WARNING 第 3 条评论缺少 source，已使用默认值
```

注意 `logging` 默认输出到标准错误流（stderr），和正常的结果输出（stdout）分开，这在管道和定时任务里是好事。需要落盘时给 `basicConfig` 加 `filename="run.log"`；生产项目通常进一步配置按大小切分文件的 `RotatingFileHandler`，现阶段知道用 `info/warning/error` 三个级别即可。

---

## 10、调用大模型：从请求到结果校验

后续章节和框架会反复用到模型调用，这里先给一个不依赖任何框架的原生写法，让你知道“框架到底替你封装了什么”。

### 10.1 用环境变量管理密钥

不要把 API Key 硬编码进代码或提交到 Git。在项目根目录建 `.env`：

```bash
# .env
LLM_API_KEY=sk-换成你的密钥
LLM_BASE_URL=https://api.example.com/v1
LLM_MODEL=your-model-name
```

把 `.env` 加进 `.gitignore`。安装 `python -m pip install python-dotenv` 后，在代码里读取：

```python
import os

# 简单方式：先把 .env 的键值加载进环境变量（需要 python-dotenv）
# pip install python-dotenv
from dotenv import load_dotenv
load_dotenv()

api_key = os.getenv("LLM_API_KEY")
base_url = os.getenv("LLM_BASE_URL")
model = os.getenv("LLM_MODEL", "gpt-4o-mini")

if not api_key:
    raise RuntimeError("未找到 LLM_API_KEY，请检查 .env 或环境变量")
```

### 10.2 OpenAI 兼容接口

下面沿用 10.1 的变量，把两段 Python 放在同一文件。先安装依赖，并把示例地址换成你信任的服务端点。确认它支持 Chat Completions 和下方参数，兼容接口的可用功能会有差异。

```bash
python -m pip install openai python-dotenv
```

```python
from openai import OpenAI

client = OpenAI(api_key=api_key, base_url=base_url, timeout=30.0, max_retries=0)

def classify_with_llm(text: str) -> str:
    resp = client.chat.completions.create(
        model=model,
        temperature=0,
        messages=[
            {"role": "system", "content": "你是评论分类器，只输出：售后/故障/咨询/其他。"},
            {"role": "user", "content": text},
        ],
    )
    if not resp.choices or resp.choices[0].finish_reason != "stop":
        raise ValueError("分类响应缺失或未正常结束")
    label = (resp.choices[0].message.content or "").strip()
    if label not in {"售后", "故障", "咨询", "其他"}:
        raise ValueError("分类结果不在允许的标签中")
    return label
```

3.4 节展示的是原始 JSON 解析出的字典。这里 SDK 返回对象，用属性读取 `choices[0].message.content`。即便请求成功，文本也可能为空或被截断。让函数显式报错，才能把调用失败和业务标签“其他”分开统计。

### 10.3 超时、重试与幂等意识

```mermaid
sequenceDiagram
    participant C as 脚本
    participant A as 模型/外部 API
    C->>A: 请求（带超时）
    A-->>C: 超时或 5xx
    C->>C: 判断可重试且未超次数
    C->>A: 指数退避后重试
    Note over C,A: 写操作必须带幂等键，避免重复执行
    A-->>C: 成功响应
```

网络调用会超时、限流（429）、偶发 5xx。生产脚本要捕获异常并做有限次退避重试，而不是无限重试：

```python
import time
from openai import APIConnectionError, APIStatusError

def call_with_retry(fn, *args, max_attempts=3, **kwargs):
    if max_attempts < 1:
        raise ValueError("至少尝试一次")
    for attempt in range(1, max_attempts + 1):
        try:
            return fn(*args, **kwargs)
        except (APIConnectionError, APIStatusError) as exc:
            if isinstance(exc, APIStatusError) and exc.status_code not in {
                408, 429, 500, 502, 503, 504
            }:
                raise
            if attempt == max_attempts:
                raise
            time.sleep(2 ** (attempt - 1))
```

调用 `call_with_retry(classify_with_llm, "首页打不开")` 最多请求三次，两次等待分别为 1 秒和 2 秒。上面用 `max_retries=0` 关闭了 [SDK 内置重试](https://github.com/openai/openai-python#retries)，避免两层循环叠加。实际服务还应识别额度耗尽等持续性错误，遵循服务端建议的等待时间，并限制总耗时。

即使只做分类，重试也可能再次计费。对扣款、发消息、创建工单等操作，超时后先查原请求的处理状态。第 0-8 章会演示如何让同一次操作的重复提交返回同一个结果。

### 10.4 流式输出与生成器 `yield`

聊天界面里回答逐字出现，是因为接口以流式返回数据块。Python 用生成器（`yield`）表示“一串可逐步产出的值”：

```python
def stream_reply(text):
    stream = client.chat.completions.create(
        model=model,
        messages=[{"role": "user", "content": text}],
        stream=True,
    )
    for chunk in stream:
        if not chunk.choices:  # 有些块只携带用量
            continue
        delta = chunk.choices[0].delta.content
        if delta:
            yield delta          # 每次产出一小段，而不是等整段完成

for piece in stream_reply("用一句话解释什么是向量"):
    print(piece, end="", flush=True)
```

调用方用 `for` 逐段消费；`yield` 让函数在每次产出后暂停并保留现场，下次迭代继续，不需要自己维护一个回调列表。

### 10.5 异步并发的直觉

先用 `asyncio.sleep` 模拟网络等待。在普通脚本里运行下面的代码，不需要密钥。

```python
import asyncio

async def classify_one(text, limit):
    async with limit:
        await asyncio.sleep(0.01)
        return "售后" if "退款" in text else "其他"

async def main():
    limit = asyncio.Semaphore(2)
    texts = ["怎么退款", "首页闪退", "退款进度"]
    tasks = [classify_one(text, limit) for text in texts]
    print(await asyncio.gather(*tasks))

asyncio.run(main())  # ['售后', '其他', '售后']
```

调用 `async def` 定义的函数先得到协程对象。`gather` 安排它们并发运行，按传入顺序收集结果。信号量只允许两个任务同时进入等待区，第三条要等前两条中至少一条离开。这限制了同时在途的请求数，每分钟能请求几次还要另做限流。

换成真实调用时使用异步客户端，并在 `async with limit` 内等待请求。直接调用 10.2 的同步函数会阻塞事件循环，其他协程无法趁网络等待继续工作。在已经运行事件循环的 Notebook 里，把最后一行换成 `await main()`。

### 10.6 用 Pydantic 约束结构化输出

当你希望模型直接返回可入库的字段而不是一段自然语言时，可用类型注解定义结构（框架的结构化输出、LangChain 的 OutputParser 底层都是类似思想）：

```bash
python -m pip install "pydantic>=2,<3"
```

```python
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field

class CommentResult(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid")
    label: Literal["售后", "故障", "咨询", "其他"]
    urgency: int = Field(ge=1, le=5, description="紧急程度 1-5")
    reason: str
```

模型返回 JSON 后，用 `CommentResult.model_validate_json(text)` 校验；字段缺失或类型错误会立刻报出明确的校验错误，而不是让脏数据流到数据库。

---

## 11、综合实战：一个可运行的评论分类流水线

```mermaid
flowchart LR
    IN["JSON 评论"] --> CLEAN["清洗与校验"]
    CLEAN --> CLS["分类函数/模型调用"]
    CLS --> STRUCT["转为 dataclass/字典"]
    STRUCT --> STAT["统计与阈值判断"]
    STAT --> OUT["写结果文件"]
    STAT --> HUMAN["统计建议转人工条数"]
```

把前面的内容串成一个完整脚本。它做四件事：

1. 从 `comments.json` 读取评论；文件不存在时自动生成样例数据。
2. 用可扩展的关键词规则分类（真实项目里这一步可以替换成 10.2 的模型调用）。
3. 统计总数、平均长度、转人工数量和标签分布。
4. 把结构化结果写入 `result.json`，并对坏 JSON、缺字段做容错。

完整代码如下，可直接复制为 `comment_pipeline.py`：

```python
#!/usr/bin/env python3
"""评论分类流水线：读取 JSON 评论 -> 规则分类 -> 统计 -> 写出结果。"""
from __future__ import annotations

import json
import sys
from collections import Counter
from dataclasses import asdict, dataclass
from pathlib import Path

@dataclass
class Comment:
    id: int
    text: str
    source: str = "app"

@dataclass
class Labeled:
    id: int
    text: str
    source: str
    label: str
    reason: str
    need_human: bool

# (标签, 关键词, 命中说明)
RULES = [
    ("售后", ("退款", "退货", "钱没到", "发票"), "命中售后关键词"),
    ("故障", ("崩溃", "卡顿", "打不开", "报错", "闪退"), "命中故障关键词"),
    ("咨询", ("怎么", "如何", "请问", "能不能"), "命中咨询关键词"),
]

HUMAN_LABELS = {"售后", "故障"}

def rule_classify(text: str):
    """返回 (标签, 原因, 是否建议转人工)。"""
    for label, words, reason in RULES:
        hit = [w for w in words if w in text]
        if hit:
            need_human = label in HUMAN_LABELS
            return label, f"{reason}:{','.join(hit)}", need_human
    return "其他", "未命中任何规则", False

def load_comments(path: Path) -> list[Comment]:
    if not path.exists():
        sample = [
            {"id": 1, "text": "付款后退款一直没到账", "source": "app"},
            {"id": 2, "text": "更新后 App 频繁崩溃闪退", "source": "ios"},
            {"id": 3, "text": "请问怎么修改绑定的手机号？", "source": "web"},
            {"id": 4, "text": "界面整体挺清爽的", "source": "android"},
            {"id": 5, "text": "退货的发票什么时候能开", "source": "web"},
            {"id": 6, "text": "首页打不开一直报错", "source": "android"},
            {"id": 7, "text": "能不能增加夜间模式", "source": "ios"},
            {"id": 8, "text": "物流速度还可以", "source": "app"},
        ]
        path.write_text(
            json.dumps(sample, ensure_ascii=False, indent=2), encoding="utf-8"
        )
        print(f"[提示] 未找到 {path.name}，已写入 {len(sample)} 条样例数据")

    try:
        raw = json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        raise SystemExit(f"[错误] {path} 不是合法 JSON：{exc}") from exc

    if not isinstance(raw, list):
        raise SystemExit("[错误] 顶层应为评论数组")

    comments = []
    seen = set()
    for pos, item in enumerate(raw, start=1):
        if not isinstance(item, dict):
            print(f"[跳过] 第 {pos} 项不是对象")
            continue
        cid = item.get("id")
        text = item.get("text")
        source = item.get("source", "app")
        if type(cid) is not int or cid in seen:
            print(f"[跳过] 第 {pos} 项的 id 不是整数或已重复")
            continue
        if not all(isinstance(v, str) and v.strip() for v in (text, source)):
            print(f"[跳过] 第 {pos} 项缺少有效文本或来源")
            continue
        seen.add(cid)
        comments.append(Comment(cid, text.strip(), source.strip()))
    return comments

def run(input_path: Path, output_path: Path) -> None:
    comments = load_comments(input_path)
    if not comments:
        raise SystemExit("[结束] 没有可处理的评论")

    results: list[Labeled] = []
    for c in comments:
        label, reason, need_human = rule_classify(c.text)
        results.append(Labeled(c.id, c.text, c.source, label, reason, need_human))

    output_path.write_text(
        json.dumps([asdict(r) for r in results], ensure_ascii=False, indent=2),
        encoding="utf-8",
    )

    counts = Counter(r.label for r in results)
    human = sum(r.need_human for r in results)
    avg_len = sum(len(r.text) for r in results) / len(results)

    print("-" * 40)
    print(f"处理总数：{len(results)}")
    print(f"平均文本长度：{avg_len:.1f} 字")
    print(f"建议转人工：{human} 条")
    print("标签分布：")
    for label, n in counts.most_common():
        print(f"  {label}: {n}")
    print(f"明细已写入：{output_path}")

if __name__ == "__main__":
    base = Path(sys.argv[1]) if len(sys.argv) > 1 else Path.cwd()
    run(base / "comments.json", base / "result.json")
```

在任意空目录运行（脚本会自动生成输入文件）：

```bash
python comment_pipeline.py
```

实际输出：

```text
[提示] 未找到 comments.json，已写入 8 条样例数据
----------------------------------------
处理总数：8
平均文本长度：10.1 字
建议转人工：4 条
标签分布：
  售后: 2
  故障: 2
  咨询: 2
  其他: 2
明细已写入：.../result.json
```

生成的 `result.json` 是带标签、命中原因和是否转人工的结构化记录，例如：

```json
{
  "id": 1,
  "text": "付款后退款一直没到账",
  "source": "app",
  "label": "售后",
  "reason": "命中售后关键词:退款",
  "need_human": true
}
```

### 11.1 换成模型时，先检查返回值

`rule_classify` 返回三个值，10.2 的 `classify_with_llm` 只返回一个字符串。直接替换会让解包失败。把 10.1 至 10.3 的定义放在主程序入口之前，再用下面的函数把两种结果统一起来。

```python
from openai import APIConnectionError, APIStatusError

def classify_or_fallback(text):
    try:
        label = call_with_retry(classify_with_llm, text)
    except (APIConnectionError, APIStatusError, ValueError) as exc:
        label, reason, _ = rule_classify(text)
        return label, f"模型失败({type(exc).__name__})，{reason}", True
    return label, "模型分类", label in HUMAN_LABELS
```

把 `run` 中的 `rule_classify(c.text)` 换成 `classify_or_fallback(c.text)` 即可。这里选择让降级记录全部进入人工复核。先用虚构评论测试，确认数据可以发送到对应服务后再处理真实评论。

### 11.2 从结果反查规则

试着追加 `{"id": 9, "text": "怎么退款？页面还一直闪退"}`。它同时命中三组关键词，但循环在第一组命中时就返回，因此标签为“售后”，转人工总数增至 5。若产品要求故障优先，就要调整规则顺序，并保留这条评论做回归测试。

再加一条 `{"id": 10, "text": null}`。程序应报告跳过，统计分母仍是 9。最后把顶层数组改成单个对象，程序应直接退出。失败时目录里可能还留着上次的 `result.json`，要结合本次退出状态判断输出是否有效。

---

## 12、Kotlin/Java 速查表、自测与下一步

### 12.1 语法速查

| 主题 | Kotlin / Java | Python |
| --- | --- | --- |
| 变量 | `var x = 1` / `int x = 1;` | `x = 1` |
| 空表示 | `null`、`String?` | `None`，判断用 `is None` |
| 字符串模板 | `"$x"`、`"${x+1}"` | `f"{x}"`、`f"{x+1}"` |
| 列表 | `listOf(1,2)` / `ArrayList` | `[1, 2]` |
| 映射 | `mapOf("a" to 1)` / `HashMap` | `{"a": 1}` |
| 取长度 | `list.size` / `str.length()` | `len(x)` |
| 循环 | `for (x in xs)` | `for x in xs:` |
| 分支 | `when(x)` | `match x:`（3.10+）或 `if/elif` |
| 函数 | `fun f(a: Int): String` | `def f(a: int) -> str:` |
| 数据类 | `data class User(...)` | 在 `class User:` 上一行写 `@dataclass` |
| 安全调用 | `user?.name` | 先判 `if user is not None`，或用 `get` |
| 异常 | `try/catch/finally` | `try/except/finally` |
| 打印 | `println(x)` | `print(x)` |
| 判等 | `==`（Kotlin 结构相等） | `==`（值相等）、`is`（同一对象） |

### 12.2 自测清单（先自己回答，再动手验证）

1. 为什么每个项目建议有独立虚拟环境？`uv run` 帮你做了哪几件事？
2. `7 / 2`、`7 // 2`、`2 ** 10`、`0.1 + 0.2` 分别得到什么？金额为什么不建议用 float 直接比较？
3. `nums[-3:]`、`nums[::-1]`、`nums[::2]` 分别是什么？切片会不会越界报错？
4. 下面的函数连续调用两次有什么问题？如何修复？

   ```python
def add(x, bucket=[]):
    bucket.append(x)
    return bucket
```

5. `*args` 和 `**kwargs` 分别收集成什么类型？调用时的 `*`、`**` 又起什么作用？
6. 从嵌套字典 `resp = {"a": {"b": 1}}` 中安全取出可能不存在的 `b`，怎么写才不会抛 `KeyError`/`TypeError`？
7. 遍历字典时如何同时拿到键和值？如何按分数对 `[{"s": 0.2}, {"s": 0.9}]` 降序排序？
8. 读写文本文件为什么建议显式指定 `encoding="utf-8"`？`with open(...)` 解决了什么问题？
9. 一段 traceback 应该先看哪一部分？`KeyError`、`AttributeError`、`TypeError` 各自优先排查什么？
10. 为什么“退款、创建工单、发消息”这类操作不能因为超时就无脑重试？正确做法需要什么前提？
11. `dataclass` 里的列表字段为什么要用 `field(default_factory=list)`？
12. 生成器里的 `yield` 和普通 `return` 有什么区别？流式输出为什么适合用它？

参考答案要点：

1. 隔离依赖版本；`uv run` 会按项目配置准备环境并在其中执行命令。
2. `3.5`、`3`、`1024`、`0.30000000000000004`；金额用整数“分”或 `Decimal`。
3. 最后三个、反转、隔一个取一个；切片边界会截到有效范围，`[1, 2][:9]` 仍有两个元素，`[1, 2][9:]` 才为空。步长为零会报错。
4. 默认列表在定义时创建一次、被多次调用共享；改为 `bucket=None` 并且只在 `bucket is None` 时创建新列表。
5. `tuple` 和 `dict`；调用处用于把列表/字典展开为位置/关键字参数。
6. 先取 `a = resp.get("a")`，再用 `a.get("b") if isinstance(a, dict) else None`。键存在但值为 `None` 时，`get` 不会使用默认值。
7. `for k, v in d.items()`；`sort(key=lambda o: o["s"], reverse=True)`。
8. 避免 Windows 默认编码导致中文乱码；`with` 保证文件自动关闭。
9. 最后一行的异常类型与消息，再定位到自己代码的栈帧；分别对应缺键、对 `None`/错误类型取属性、类型不匹配。
10. 超时不代表服务端没执行成功，重试可能重复扣款/重复发单；需要幂等键、先查询状态或去重。
11. 与可变默认参数同一原因：避免所有实例共享同一个列表。
12. `yield` 每次产出一个值并暂停保留现场，可被 `for` 持续消费；`return` 一次性结束函数。

### 12.3 下一步

能读懂并运行本章脚本后，你已经具备学习后续内容的最低 Python 基础。下一篇进入**函数、导数与梯度**：不堆数学证明，而是用可运行的小程序讲清楚“模型到底是怎么根据误差自己改参数的”，这是理解训练、微调以及很多模型参数（学习率、batch、epoch）的前提。

如果暂时不碰训练原理，也可以直接跳到向量与 Embedding、概率评测两章；这三章彼此相对独立，按你当前项目最需要的顺序阅读即可。

---

<!-- chapter-nav -->

[📚 返回大纲](教程目录大纲.md) ｜ [0-2 函数、梯度与优化 →](0-2-函数梯度与优化.md)
