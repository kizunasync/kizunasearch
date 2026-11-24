import re


def _args(table, query, field=None, comparison=None, options=None):
    if not re.fullmatch(r"[a-z][a-z0-9_]{0,37}", table):
        raise ValueError("Invalid table name.")
    if not isinstance(query, str) or len(query) > 80:
        raise ValueError("Queries can contain up to 80 characters.")
    args = dict(q=query, search_field=field, comparison=comparison, options=options)
    return "kizunasearch_" + table, {key: value for key, value in args.items() if value is not None}


def _page_args(table, query, page=None, **kwargs):
    name, args = _args(table, query, **kwargs)
    args["page"] = {} if page is None else page
    return name + "_page", args


def search(client, table, query, **kwargs):
    return client.rpc(*_args(table, query, **kwargs)).execute().data


async def search_async(client, table, query, **kwargs):
    response = await client.rpc(*_args(table, query, **kwargs)).execute()
    return response.data


def search_page(client, table, query, **kwargs):
    return client.rpc(*_page_args(table, query, **kwargs)).execute().data


async def search_page_async(client, table, query, **kwargs):
    response = await client.rpc(*_page_args(table, query, **kwargs)).execute()
    return response.data


def matches(text, positions):
    end = 0
    for offset, length in positions:
        if offset < end or length < 1 or offset + length > len(text):
            raise ValueError("Invalid character range.")
        end = offset + length
        yield text[offset:end]
